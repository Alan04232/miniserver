import unittest
from collect import normalize,valid_url,plain,approved_feed,approved_image,read_limited
class Tests(unittest.TestCase):
    def test_plain(self): self.assertEqual(plain('<p>AI &amp; hardware</p>'),'AI & hardware')
    def test_links(self): self.assertFalse(valid_url('javascript:alert(1)'));self.assertTrue(valid_url('https://example.org'))
    def test_normalize(self):
        e={'title':'<b>News</b>','link':'https://example.org/a','summary':'Test','media_content':[{'url':'https://www.nasa.gov/a.jpg','type':'image/jpeg'}]}
        a=normalize(e,{'name':'Test','category':'AI'});self.assertEqual(a['title'],'News');self.assertEqual(a['image'],e['media_content'][0]['url']);self.assertEqual(a['summary_type'],'source excerpt');self.assertEqual(a['id'],normalize(e,{'name':'Test','category':'AI'})['id'])
    def test_reject(self): self.assertIsNone(normalize({'title':'Test','link':'file:///x'},{'name':'Test','category':'AI'}))
    def test_network_boundaries(self):
        for url in ['http://www.nasa.gov/feed/','https://www.nasa.gov.evil.com/feed/','https://user@www.nasa.gov/feed/','https://127.0.0.1/','https://[::1]/','https://device.local/','https://www.nasa.gov:8080/']:
            self.assertFalse(approved_feed(url),url)
        self.assertTrue(approved_feed('https://www.nasa.gov/feed/'));self.assertFalse(approved_image('https://evil.example.com/img.jpg'))
    def test_stream_limits(self):
        class Response:
            status_code=200;headers={}
            def iter_content(self,chunk_size):return iter([b'abc',b'def'])
        r=Response();self.assertEqual(read_limited(r,6),b'abcdef')
        with self.assertRaises(ValueError):read_limited(r,5)
        r.status_code=302
        with self.assertRaises(ValueError):read_limited(r,10)
if __name__=='__main__': unittest.main()
