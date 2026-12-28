#include "GLWidget.h"

#include <QFile>
#include <QKeyEvent>
#include <QOpenGLContext>
#include <algorithm>
#include <cmath>

namespace {
constexpr double duration = 72;
constexpr double transition = 45;

QByteArray source(const char *path)
{
	QFile file(QString::fromLatin1(path));
	if (!file.open(QIODevice::ReadOnly))
		qFatal("Cannot read %s", path);
	return file.readAll();
}
}

GLWidget::GLWidget(QWidget *parent)
	: QOpenGLWidget(parent)
{
	setWindowTitle(QStringLiteral("SINGULARITY  —  特異点"));
	resize(1280, 720);
	timer_.setTimerType(Qt::PreciseTimer);
	connect(&timer_, &QTimer::timeout, this, QOverload<>::of(&GLWidget::update));
	timer_.start(16);
}

GLWidget::~GLWidget()
{
	cleanup();
}

void GLWidget::cleanup()
{
	if (!context())
		return;
	disconnect(context(), &QOpenGLContext::aboutToBeDestroyed, this, &GLWidget::cleanup);
	makeCurrent();
	for (auto &level : levels_)
		level.reset();
	station_.reset();
	infinity_.reset();
	downsample_.reset();
	compose_.reset();
	vao_.destroy();
	gpuTimer_.destroy();
	pending_ = false;
	doneCurrent();
}

std::unique_ptr<GLWidget::Program> GLWidget::load(const char *path)
{
	QByteArray frag = source(path);
	frag.replace("#include \"common.glsl\"", source(":/shaders/common.glsl"));
	auto program = std::make_unique<Program>();
	if (!program->addShaderFromSourceCode(QOpenGLShader::Vertex, source(":/shaders/screen.vert"))
		|| !program->addShaderFromSourceCode(QOpenGLShader::Fragment, frag)
		|| !program->link())
		qFatal("%s: %s", path, qPrintable(program->log()));
	return program;
}

void GLWidget::initializeGL()
{
	initializeOpenGLFunctions();
	connect(context(), &QOpenGLContext::aboutToBeDestroyed, this, &GLWidget::cleanup);
	station_ = load(":/shaders/station.frag");
	infinity_ = load(":/shaders/infinity.frag");
	downsample_ = load(":/shaders/downsample.frag");
	compose_ = load(":/shaders/compose.frag");
	compose_->bind();
	const GLint units[] = { 0, 1, 2, 3, 4, 5 };
	compose_->setUniformValueArray("layers", units, int(levels_.size()));
	compose_->release();
	vao_.create();
	gpuTimer_.create();
	clock_.start();
}

void GLWidget::resizeTargets(QSize size)
{
	if (levels_[0] && levels_[0]->size() == size)
		return;

	for (auto &level : levels_) {
		level = std::make_unique<QOpenGLFramebufferObject>(size, QOpenGLFramebufferObject::NoAttachment, GL_TEXTURE_2D, GL_RGBA16F);
		if (!level->isValid())
			qFatal("Cannot create HDR framebuffer");
		glBindTexture(GL_TEXTURE_2D, level->texture());
		glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
		glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
		glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
		glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
		size = (size / 2).expandedTo(QSize(1, 1));
	}
}

// Poll the previous frame without stalling. Leave some time for Qt's compositor.
void GLWidget::adjustScale()
{
	if (!pending_ || !gpuTimer_.isResultAvailable())
		return;
	pending_ = false;
	gpuMs_ += gpuTimer_.waitForResult() * 1e-6;
	if (++samples_ == 24) {
		double ms = gpuMs_ / samples_;
		if (ms > 15 || ms < 9)
			scale_ = std::clamp(scale_ + (ms > 15 ? -0.1 : 0.1), 0.5, 1.0);
		gpuMs_ = 0;
		samples_ = 0;
	}
}

void GLWidget::paintGL()
{
	const QSize output = size() * devicePixelRatioF();
	if (output.isEmpty())
		return;
	adjustScale();
	QSize render = output;
	if (render.width() > 1920 || render.height() > 1080)
		render.scale(1920, 1080, Qt::KeepAspectRatio);
	resizeTargets((render * scale_).expandedTo(QSize(1, 1)));

	const bool measure = gpuTimer_.isCreated() && !pending_ && timer_.isActive();
	if (measure)
		gpuTimer_.begin();
	vao_.bind();
	const double t = playhead();
	Program &scene = t < transition ? *station_ : *infinity_;
	levels_[0]->bind();
	glViewport(0, 0, levels_[0]->width(), levels_[0]->height());
	scene.bind();
	scene.setUniformValue("time", float(t));
	scene.setUniformValue("resolution", QVector2D(levels_[0]->width(), levels_[0]->height()));
	glDrawArrays(GL_TRIANGLES, 0, 3);

	downsample_->bind();
	glActiveTexture(GL_TEXTURE0);
	for (size_t i = 1; i < levels_.size(); ++i) {
		levels_[i]->bind();
		glViewport(0, 0, levels_[i]->width(), levels_[i]->height());
		glBindTexture(GL_TEXTURE_2D, levels_[i - 1]->texture());
		glDrawArrays(GL_TRIANGLES, 0, 3);
	}

	glBindFramebuffer(GL_FRAMEBUFFER, defaultFramebufferObject());
	glViewport(0, 0, output.width(), output.height());
	compose_->bind();
	compose_->setUniformValue("time", float(t));
	for (size_t i = 0; i < levels_.size(); ++i) {
		glActiveTexture(GL_TEXTURE0 + i);
		glBindTexture(GL_TEXTURE_2D, levels_[i]->texture());
	}
	glDrawArrays(GL_TRIANGLES, 0, 3);
	glActiveTexture(GL_TEXTURE0);
	compose_->release();
	vao_.release();
	if (measure) {
		gpuTimer_.end();
		pending_ = true;
	}
}

double GLWidget::playhead() const
{
	return std::fmod(position_ + (timer_.isActive() ? clock_.elapsed() * 0.001 : 0), duration);
}

void GLWidget::seek(double seconds)
{
	position_ = std::fmod(seconds + duration, duration);
	clock_.restart();
	update();
}

void GLWidget::keyPressEvent(QKeyEvent *event)
{
	switch (event->key()) {
	case Qt::Key_Space:
		if (!event->isAutoRepeat()) {
			seek(playhead());
			if (timer_.isActive())
				timer_.stop();
			else
				timer_.start();
		}
		break;
	case Qt::Key_Left:
		seek(playhead() - 5);
		break;
	case Qt::Key_Right:
		seek(playhead() + 5);
		break;
	case Qt::Key_Home:
	case Qt::Key_1:
		seek(0);
		break;
	case Qt::Key_2:
		seek(16);
		break;
	case Qt::Key_3:
		seek(32);
		break;
	case Qt::Key_4:
		seek(transition);
		break;
	case Qt::Key_F11:
		if (!event->isAutoRepeat()) {
			if (isFullScreen())
				showNormal();
			else
				showFullScreen();
		}
		break;
	case Qt::Key_Escape:
		if (isFullScreen())
			showNormal();
		else
			close();
		break;
	default:
		QOpenGLWidget::keyPressEvent(event);
	}
}
