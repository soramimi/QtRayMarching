#include "GLWidget.h"

#include <QFile>
#include <QKeyEvent>
#include <QOpenGLContext>
#include <algorithm>
#include <cmath>
#include <random>
#include <vector>

namespace {
constexpr double duration = 120;

QByteArray source(const char *path)
{
	QFile file(QString::fromLatin1(path));
	if (!file.open(QIODevice::ReadOnly))
		qFatal("Cannot read %s", path);
	QByteArray result;
	while (!file.atEnd()) {
		QByteArray line = file.readLine();
		if (line.startsWith("#include ")) {
			QByteArray name = line.split('"').value(1);
			result += source((":/shaders/" + name).constData());
		} else {
			result += line;
		}
	}
	return result;
}
}

GLWidget::GLWidget(QWidget *parent)
	: QOpenGLWidget(parent)
{
	setWindowTitle(QStringLiteral("WILDERNESS  —  悠久の大地"));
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
	heights_.reset();
	sky_.reset();
	if (noise_)
		glDeleteTextures(1, &noise_);
	noise_ = 0;
	clouds_.reset();
	landscape_.reset();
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
	auto terrain = load(":/shaders/terrain.frag");
	clouds_ = load(":/shaders/clouds.frag");
	landscape_ = load(":/shaders/landscape.frag");
	downsample_ = load(":/shaders/downsample.frag");
	compose_ = load(":/shaders/compose.frag");
	// A periodic random field supplies filtered noise for rock, water and clouds.
	std::mt19937 rng(479);
	std::vector<GLubyte> pixels(256 * 256);
	for (auto &v : pixels)
		v = GLubyte(rng() >> 24);
	glGenTextures(1, &noise_);
	bindTexture(0, noise_);
	glTexImage2D(GL_TEXTURE_2D, 0, GL_R8, 256, 256, 0, GL_RED, GL_UNSIGNED_BYTE, pixels.data());
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);

	vao_.create();
	vao_.bind();
	heights_ = target(QSize(4096, 4096), GL_RG32F);
	heights_->bind();
	glViewport(0, 0, heights_->width(), heights_->height());
	bindTexture(0, noise_);
	terrain->bind();
	glDrawArrays(GL_TRIANGLES, 0, 3);
	glBindFramebuffer(GL_FRAMEBUFFER, defaultFramebufferObject());
	terrain->release();
	vao_.release();
	landscape_->bind();
	landscape_->setUniformValue("groundMap", 1);
	landscape_->setUniformValue("cloudMap", 2);
	landscape_->release();
	compose_->bind();
	const GLint units[] = { 0, 1, 2, 3, 4, 5 };
	compose_->setUniformValueArray("layers", units, int(levels_.size()));
	compose_->release();
	gpuTimer_.create();
	clock_.start();
}

void GLWidget::bindTexture(int unit, GLuint texture)
{
	glActiveTexture(GL_TEXTURE0 + unit);
	glBindTexture(GL_TEXTURE_2D, texture);
}

std::unique_ptr<QOpenGLFramebufferObject> GLWidget::target(QSize size, GLenum format)
{
	auto fbo = std::make_unique<QOpenGLFramebufferObject>(size, QOpenGLFramebufferObject::NoAttachment, GL_TEXTURE_2D, format);
	if (!fbo->isValid())
		qFatal("Cannot create framebuffer");
	bindTexture(0, fbo->texture());
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_LINEAR);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, GL_CLAMP_TO_EDGE);
	glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, GL_CLAMP_TO_EDGE);
	return fbo;
}

void GLWidget::resizeTargets(QSize size)
{
	if (levels_[0] && levels_[0]->size() == size)
		return;

	for (auto &level : levels_) {
		level = target(size);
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
	if (!quality_ && (render.width() > 1920 || render.height() > 1080))
		render.scale(1920, 1080, Qt::KeepAspectRatio);
	resizeTargets((render * (quality_ ? 1.0 : scale_)).expandedTo(QSize(1, 1)));

	const int skySize = quality_ ? 1280 : 768;
	if (!sky_ || sky_->width() != skySize)
		sky_ = target(QSize(skySize, skySize));

	const bool measure = !quality_ && gpuTimer_.isCreated() && !pending_ && timer_.isActive();
	if (measure)
		gpuTimer_.begin();
	vao_.bind();
	const double t = playhead();
	// The hemispherical cloud map is shared by the sky and its reflection.
	bindTexture(0, noise_);
	sky_->bind();
	glViewport(0, 0, sky_->width(), sky_->height());
	clouds_->bind();
	clouds_->setUniformValue("time", float(t));
	glDrawArrays(GL_TRIANGLES, 0, 3);

	levels_[0]->bind();
	glViewport(0, 0, levels_[0]->width(), levels_[0]->height());
	bindTexture(1, heights_->texture());
	bindTexture(2, sky_->texture());
	landscape_->bind();
	landscape_->setUniformValue("time", float(t));
	landscape_->setUniformValue("quality", int(quality_));
	landscape_->setUniformValue("resolution", QVector2D(levels_[0]->width(), levels_[0]->height()));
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
	compose_->setUniformValue("resolution", QVector2D(output.width(), output.height()));
	for (size_t i = 0; i < levels_.size(); ++i) {
		bindTexture(int(i), levels_[i]->texture());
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
		seek(20);
		break;
	case Qt::Key_3:
		seek(45);
		break;
	case Qt::Key_4:
		seek(75);
		break;
	case Qt::Key_5:
		seek(100);
		break;
	case Qt::Key_Q:
		if (!event->isAutoRepeat()) {
			quality_ = !quality_;
			setWindowTitle(quality_ ? QStringLiteral("WILDERNESS  —  悠久の大地  [HQ]") : QStringLiteral("WILDERNESS  —  悠久の大地"));
			update();
		}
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
