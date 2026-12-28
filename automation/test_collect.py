import unittest
from collect import normalize,valid_url,plain
class Tests(unittest.TestCase):
    def test_plain(self): self.assertEqual(plain('<p>AI &amp; hardware</p>'),'AI & hardware')
    def test_links(self): self.assertFalse(valid_url('javascript:alert(1)'));self.assertTrue(valid_url('https://example.org'))
    def test_normalize(self):
        e={'title':'<b>News</b>','link':'https://example.org/a','summary':'Test','media_content':[{'url':'https://example.org/a.jpg','type':'image/jpeg'}]}
        a=normalize(e,{'name':'Test','category':'AI'});self.assertEqual(a['title'],'News');self.assertEqual(a['image'],e['media_content'][0]['url']);self.assertEqual(a['summary_type'],'source excerpt');self.assertEqual(a['id'],normalize(e,{'name':'Test','category':'AI'})['id'])
    def test_reject(self): self.assertIsNone(normalize({'title':'Test','link':'file:///x'},{'name':'Test','category':'AI'}))
if __name__=='__main__': unittest.main()
