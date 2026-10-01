import urllib.request

urls = [
    "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQE7a-70tklw4tMyZJrVd2Y2AM5pER1jVjS6FqQIWf_i8McTSaQQKFFjsyDdiqAfrbYmOcCeQqs-pQ1DdGsbxxG0Hdjj7k0tY33KBmADCtwozQJJ76mfGXFG8DdSbrxzzbzH",
    "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGn7W5t7yvo2d-BXdmB2ivKXGLnfyP2MClMu6oGl9qgP6LIWJB8sK-gEQSRGkYbUz2WY4Fpy4GUhWF_FtLzsIiAP_aqPkBGU3vG3IBNNczaGYk1ynSQXyQt1pR8jgN_Xpfe",
    "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQEDT5PxLbgjXCyMNk4cTxDzHPeIm5Z-yvzfclLuWTHXLUq8WInN-jL3Dntxs95u_izfpOkwftPdPWwKgcnHQOpRuknI4GUPVxLBsKuFrrSucvT6sTsj1VBkOLY9FHOAECxX"
]

for u in urls:
    try:
        req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
        res = urllib.request.urlopen(req, timeout=5)
        print("Resolved:", res.geturl(), flush=True)
    except Exception as e:
        print("Err:", e, flush=True)
