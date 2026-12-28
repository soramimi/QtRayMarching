#include "GLWidget.h"
#include <QApplication>
#include <QSurfaceFormat>

int main(int argc, char *argv[])
{
	// GLSL 4.00 を使用するため、デスクトップ版 OpenGL を指定する。
	QSurfaceFormat format;
	format.setRenderableType(QSurfaceFormat::OpenGL);
	format.setVersion(4, 0);
	format.setProfile(QSurfaceFormat::CoreProfile);
	QSurfaceFormat::setDefaultFormat(format);

	QApplication a(argc, argv);
	GLWidget w;
	w.show(); //表示
	return a.exec();
}
