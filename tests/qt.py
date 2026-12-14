from pathlib import Path
from PySide6.QtCore import QTimer
from PySide6.QtWidgets import QApplication,QLineEdit,QWidget,QVBoxLayout
app=QApplication(['gt-test','-platform','wayland'])
window=QWidget()
window.setWindowTitle('GhostType-Test')
window.resize(820,140)
layout=QVBoxLayout(window)
entry=QLineEdit()
password=QLineEdit()
password.setEchoMode(QLineEdit.Password)
layout.addWidget(entry)
layout.addWidget(password)
entry.textChanged.connect(lambda text:print('GT_FIELD',text,flush=True))
window.show()
entry.setFocus()
def sensitive():
    if (Path.home()/'sensitive').exists():
        password.setFocus()
        timer.stop()
timer=QTimer()
timer.timeout.connect(sensitive)
timer.start(80)
app.exec()
