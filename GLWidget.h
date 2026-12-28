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
	void resizeTargets(QSize size);
	void adjustScale();
	double playhead() const;
	void seek(double seconds);

	std::unique_ptr<Program> station_, infinity_, downsample_, compose_;
	QOpenGLVertexArrayObject vao_;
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
