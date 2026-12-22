"""Fit a small metric classifier. Keep regression questions separate from this file."""
import json
from pathlib import Path
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.linear_model import LogisticRegression
examples={
'revenue':'revenue|sales|sales value|net revenue|sales amount|money earned|turnover|income|how much did we sell|net sales|revenue kitna hua|bikri|kitni sale hui|total sale|gross revenue',
'profit':'profit|profit earned|net profit|earnings after cost|gross profit|how much profit|munafa|profit kitna hua|profitability',
'units':'units|units sold|quantity|quantity sold|items sold|volumes|how many pieces|sales volume|number of items|kitne units bike|pieces sold|products sold',
'orders':'orders|order count|how many orders|transactions|transaction count|total purchases|number of orders|count orders|kitne orders aaye|purchases',
'aov':'aov|average order value|average basket size|average transaction value|mean order value|average order amount|average sale value|revenue per order|average ticket size',
'margin':'margin|profit margin|gross margin|profit percentage|margin percent|profit rate|profit as a percentage of revenue',
'customers':'customers|customer count|shoppers|buyers|unique customers|distinct buyers|customer base|unique shoppers|number of customers|kitne customers'}
pairs=[(s,k) for k,ss in examples.items() for s in ss.split('|')]
vec=CountVectorizer(binary=True,token_pattern=r'(?u)\b[a-z]+\b')
x=vec.fit_transform([s for s,_ in pairs])
model=LogisticRegression(class_weight='balanced',C=9,max_iter=1000).fit(x,[k for _,k in pairs])
obj=dict(labels=model.classes_.tolist(),vocab=vec.get_feature_names_out().tolist(),
         weights=model.coef_.round(8).tolist(),bias=model.intercept_.round(8).tolist())
Path('web/model.js').write_text('const intent='+json.dumps(obj,separators=(',',':'))+';\nif(typeof module!=="undefined") module.exports=intent;\n')
print('Training utterances:',len(pairs))
