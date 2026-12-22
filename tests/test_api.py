import json
import unittest
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient
from server import app

request=dict(question='Top 3 products by revenue',latest='2025-12-28')
valid={'plan':dict(metric='revenue',group='product',filters={},period='all',sort='desc',limit=3),'clarification':''}
client=TestClient(app)

def reply(obj):
    return httpx.Response(200,json={'response':json.dumps(obj)},request=httpx.Request('POST','http://127.0.0.1'))

class TestGateway(unittest.TestCase):
    def test_health(self):
        self.assertEqual(client.get('/api/health').status_code,200)
    def test_extra(self):
        self.assertEqual(client.post('/api/plan',json={**request,'sql':'test'}).status_code,422)
    @patch('server.httpx.post')
    def test_repair(self,call):
        call.side_effect=[reply({'sql':'bad'}),reply(valid)]
        response=client.post('/api/plan',json=request).json()
        self.assertEqual(response['plan'],valid['plan'])
        self.assertEqual(response['attempts'],2)
    @patch('server.httpx.post')
    def test_bad_plan(self,call):
        call.return_value=reply({**valid,'plan':{**valid['plan'],'limit':101}})
        self.assertEqual(client.post('/api/plan',json=request).status_code,502)
        self.assertEqual(call.call_count,2)
    @patch('server.httpx.post')
    def test_abstain(self,call):
        call.return_value=reply(dict(plan=None,clarification='Which metric?'))
        self.assertIsNone(client.post('/api/plan',json=request).json()['plan'])
    @patch('server.httpx.post',side_effect=httpx.ConnectError('unavailable'))
    def test_offline(self,call):
        self.assertEqual(client.post('/api/plan',json=request).status_code,503)
    @patch('server.httpx.post')
    def test_calendar_tool(self,call):
        call.side_effect=[reply(dict(inspect='calendar',plan=None,clarification='')),reply(valid)]
        r=client.post('/api/plan',json={**request,'latest':'2025-01-20'}).json()
        self.assertEqual(r['tools'],['calendar'])
        self.assertIn('2024-12',call.call_args.kwargs['json']['prompt'])
    @patch('server.httpx.post')
    def test_bound(self,call):
        call.return_value=reply(dict(inspect='definitions',plan=None,clarification=''))
        self.assertEqual(client.post('/api/plan',json=request).status_code,502)
        self.assertEqual(call.call_count,3)
    @patch('server.httpx.post')
    def test_no_unknown_tools(self,call):
        call.return_value=reply(dict(inspect='execute',plan=None,clarification=''))
        self.assertEqual(client.post('/api/plan',json=request).status_code,502)
