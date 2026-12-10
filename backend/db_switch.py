"""
数据库切换开关：让 PyCharm 里改一个环境变量就能切 SQLite / MySQL 5.7。

用法（在 PyCharm 的 Run Configuration → Environment variables 里加）：
  DB_ENGINE=mysql          # 不填默认 sqlite
  DB_PASSWORD=你的密码     # MySQL root 密码

设计原因：本机 MySQL 5.7 + Python 3.14，Django 4.2 起就要求 MySQL 8+，
       最后一个支持 5.7 的是 Django 4.1（见 requirements-mysql57.txt）。
"""
import os


def use_mysql():
    return os.environ.get('DB_ENGINE', 'sqlite').lower() in ('mysql', 'mysql57', '5.7')
