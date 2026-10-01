import urllib.request
import re

redirect_urls = [
    "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFDxeopDvmb_g0CmErmGf-iynXiEelv98HD345gmorAMTBJa0H5UuTUs2wZ8Q7mV7XgYJyJaDFHXRXYXJzNjQDX7veaISRgs5VR0G0CeKF1uq6MjWABnR3flXGKNdWBllKI",
    "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFnNO_plfPlG8yat-IJ12ErUotlxQc58isMEEfIdg7uQDwjSq-F5buTDv23ZADaS34gCXvokQ4T-no9-EWWlgFfsCOfa6fMDScOvkYXxZbQlwoi5W6fg-2LRrrf32dZXdf7",
    "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQHnKt-BfzXiEv1ysDN8AbFli7-PQvKZFTPLpXqyLVkbxJr1TiZMbSnxFUfwQSbABuwVkXewObprkKzRiVZrU3lf0nTre_x637yDfLmhoYlMEOHq5Sx7UwJHFQx32CUyMSJf",
    "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGyw6ij2RTi64rtt0f1_oZMQnxF85qouLiPQaVrvrpUMSZsVrZCtYz0sgCfn4b4ZapG2ifyzXj2BFoMttFbg3ysswTA7drmoSKiMHfuvvgFcrpqNXrvGdX9q_h14OggkktA",
    "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGSBa6umlNIGw53MxTaVPCfB87qqZ7DXYamHR4g3ME9Un9F6Iu_RrGJn3sgPhnx-24U1xzI1FQIY60J8WfAFar1scgqQdAv1p8jf2NrVd56_oynYk6hwWuMtTjmkLXkAUQM"
]

for url in redirect_urls:
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        res = urllib.request.urlopen(req, timeout=5)
        final_url = res.geturl()
        print("Resolved:", final_url, flush=True)
    except Exception as e:
        print("Error:", e, flush=True)
