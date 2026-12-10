"""通用工具：时间格式、金额、分页参数、学号脱敏、状态文案。"""
import re
from datetime import datetime, timedelta, date
from django.utils import timezone

DT_FORMAT = '%Y-%m-%d %H:%M:%S'
DATE_FORMAT = '%Y-%m-%d'


def fmt_dt(value):
    """统一 yyyy-MM-dd HH:mm:ss，绝不返回 ISO 8601 / Z。"""
    if not value:
        return None
    if isinstance(value, str):
        return value.replace('T', ' ')[:19].split('+')[0].split('.')[0]
    if isinstance(value, datetime):
        if timezone.is_aware(value):
            value = timezone.localtime(value)
        return value.strftime(DT_FORMAT)
    return str(value)


def fmt_date(value):
    if not value:
        return None
    if isinstance(value, datetime):
        return value.strftime(DATE_FORMAT)
    if isinstance(value, date):
        return value.strftime(DATE_FORMAT)
    return str(value)[:10]


def money(value):
    return float(round(float(value or 0), 2))


def mask_identity(value):
    s = str(value or '')
    if len(s) <= 4:
        return s
    if len(s) <= 8:
        return s[:2] + '****' + s[-2:]
    return s[:4] + '****' + s[-2:]


def today():
    return timezone.localdate()


def date_range(start, end, default_days=7):
    d1 = start or fmt_date(today())
    d2 = end or fmt_date(today() + timedelta(days=default_days - 1))
    return d1, d2


def page_args(request, default_size=10, max_size=50):
    try:
        page = max(1, int(request.query_params.get('page', 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        size = int(request.query_params.get('pageSize', default_size))
    except (TypeError, ValueError):
        size = default_size
    size = max(1, min(max_size, size))
    return page, size


def slice_page(queryset, page, size):
    start = (page - 1) * size
    return list(queryset[start:start + size])


def parse_dt(value):
    """解析 yyyy-MM-dd HH:mm:ss，兼容 ISO。"""
    if isinstance(value, datetime):
        return value
    s = str(value or '').replace('T', ' ')[:19]
    for fmt in (DT_FORMAT, '%Y-%m-%d %H:%M', DATE_FORMAT):
        try:
            parsed = datetime.strptime(s, fmt)
            return timezone.make_aware(parsed) if timezone.is_naive(parsed) else parsed
        except ValueError:
            continue
    return None


def gen_no(prefix):
    now = timezone.localtime()
    return prefix + now.strftime('%Y%m%d%H%M%S') + str(now.microsecond // 1000).zfill(3)


def normalize_phone(s):
    return re.sub(r'\D', '', str(s or ''))[:20]
