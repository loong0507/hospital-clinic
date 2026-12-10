"""候诊队列 WebSocket：按科室分组推送，token 放 query string。"""
import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from common.auth import decode_token
from users.models import SysUser


class QueueConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.department_id = int(self.scope['url_route']['kwargs']['department_id'])
        self.group_name = 'queue_%s' % self.department_id
        token = self.scope['query_string'].decode().replace('token=', '')
        payload = decode_token(token) if token else None
        user = await database_sync_to_async(lambda: SysUser.objects.filter(id=payload.get('userId')).first())() if payload else None
        if not user:
            await self.close(code=4401)
            return
        self.user_id = user.id
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        if hasattr(self, 'group_name'):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def queue_message(self, event):
        """group_send type='queue.message' 会走到这里。"""
        body = dict(event.get('payload') or {})
        # myQueueNo 按当前连接的用户计算，避免把所有人的序号广播给所有人
        mine = (body.get('perUser') or {}).get(str(self.user_id))
        if mine is not None:
            body['myQueueNo'] = mine
        body.pop('perUser', None)
        await self.send(text_data=json.dumps(body, ensure_ascii=False))
