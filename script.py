import requests
import urllib.parse

your_user_id = "8c3cdc47-2447-4dc2-ab79-a1a1282d7610"
access_token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI4YzNjZGM0Ny0yNDQ3LTRkYzItYWI3OS1hMWExMjgyZDc2MTAiLCJ1c2VyTmFtZSI6Im1laXlhIiwidXNlckRpc3BsYXlOYW1lIjoibWVpeWEiLCJ1c2VyUGZwIjpudWxsLCJpYXQiOjE3NDYzNzg1NjcsImV4cCI6MTc0NjQwMDE2N30.35vf99zmR1p90RXlhhNJSDq0jp_oWSHV-BrJQuJFiHc"
refresh_token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI4YzNjZGM0Ny0yNDQ3LTRkYzItYWI3OS1hMWExMjgyZDc2MTAiLCJ1c2VyTmFtZSI6Im1laXlhIiwidXNlckRpc3BsYXlOYW1lIjoibWVpeWEiLCJ1c2VyUGZwIjpudWxsLCJpYXQiOjE3NDYzNzg1NjcsImV4cCI6MTc0Njk4MzM2N30.R-WVionn1Ye6mv3LRUce7KRXc5VWRpMBsveW8Fz3FHA"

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