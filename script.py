import requests
import urllib.parse

your_user_id = "0e0c2b1f-2dd3-4ee8-84d8-78308299bf8c"
access_token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIwZTBjMmIxZi0yZGQzLTRlZTgtODRkOC03ODMwODI5OWJmOGMiLCJ1c2VyTmFtZSI6Im1laXlhIiwidXNlckRpc3BsYXlOYW1lIjoibWVpeWEiLCJ1c2VyUGZwIjpudWxsLCJpYXQiOjE3NDc4MjM0NDQsImV4cCI6MTc0Nzg0NTA0NH0.2B-ptKmrEKoc4nTfnHHF6a301oLrp18BfgOPdJXp0so"
refresh_token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIwZTBjMmIxZi0yZGQzLTRlZTgtODRkOC03ODMwODI5OWJmOGMiLCJ1c2VyTmFtZSI6Im1laXlhIiwidXNlckRpc3BsYXlOYW1lIjoibWVpeWEiLCJ1c2VyUGZwIjpudWxsLCJpYXQiOjE3NDc4MjM0NDQsImV4cCI6MTc0ODQyODI0NH0.ubxy8Mumb4zSonZ1UlE2vbb7xbYN6-b_6voqymtbf-k"

o = {"website_id": "anikuro", "owner": your_user_id, "url": "https://anikuro.ru/"}
# Fix: Added colon after "refresh_token" key
l = requests.post("http://localhost:4000/api/website/create_website", json=o, cookies={"access_token": access_token, "refresh_token": refresh_token})
print(l)
print(l.content)

text = "anikuro$$$<<<>>>...https://anikuro.ru/watch/?id=21&ep=1$$$<<<>>>...21_episode_comments"
# Note: encoded_text is used before assignment. You might need to define it first.
# Example: encoded_text = urllib.parse.quote(text)
payload = {"comment_section_id": text, "website_id": "anikuro", "url": "https://anikuro.ru/watch/?id=21&ep=1", "title": "adsdasdasd"}
k = requests.post("http://localhost:4000/api/comment_section/verify_section", json=payload)
# print(encoded_text) # This line will cause a NameError if encoded_text is not defined above
print(k)
print(k.content)