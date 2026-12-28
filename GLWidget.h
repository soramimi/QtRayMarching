#ifndef GLWIDGET_H
#define GLWIDGET_H

#include <QElapsedTimer>
#include <QOpenGLFramebufferObject>
#include <QOpenGLFunctions>
#include <QOpenGLShaderProgram>
#include <QOpenGLTimerQuery>
#include <QOpenGLVertexArrayObject>
#include <QOpenGLWidget>
#include <QTimer>
#include <array>
#include <memory>

class GLWidget : public QOpenGLWidget, protected QOpenGLFunctions {
public:
	explicit GLWidget(QWidget *parent = nullptr);
	~GLWidget() override;

protected:
	void initializeGL() override;
	void paintGL() override;
	void keyPressEvent(QKeyEvent *event) override;

private:
	using Program = QOpenGLShaderProgram;
	void cleanup();
	std::unique_ptr<Program> load(const char *path);
	std::unique_ptr<QOpenGLFramebufferObject> target(QSize size, GLenum format = GL_RGBA16F);
	void bindTexture(int unit, GLuint texture);
	void resizeTargets(QSize size);
	void adjustScale();
	double playhead() const;
	void seek(double seconds);

	std::unique_ptr<Program> clouds_, landscape_, downsample_, compose_;
	QOpenGLVertexArrayObject vao_;
	std::unique_ptr<QOpenGLFramebufferObject> heights_, sky_;
	GLuint noise_ = 0;
	bool quality_ = false;
	std::array<std::unique_ptr<QOpenGLFramebufferObject>, 6> levels_;
	QOpenGLTimerQuery gpuTimer_;
	bool pending_ = false;
	int samples_ = 0;
	double gpuMs_ = 0;
	double scale_ = 1;

	QTimer timer_;
	QElapsedTimer clock_;
	double position_ = 0;
};

#endif // GLWIDGET_H
