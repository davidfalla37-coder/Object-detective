#include<bits/stdc++.h>
using namespace std;
struct Trie{int link=0;int go[36]={};vector<string> hits;};
int main(){
 ios::sync_with_stdio(false);cin.tie(nullptr);
 vector<Trie> a(1);string s;ifstream f("patterns");
 auto idx=[](unsigned char c){return c>='0'&&c<='9'?c-'0':(c|32)>='a'&&(c|32)<='z'?(c|32)-'a'+10:-1;};
 while(f>>s){int u=0;for(char c:s){int x=idx(c);if(!a[u].go[x]){a[u].go[x]=a.size();a.emplace_back();}u=a[u].go[x];}a[u].hits.push_back(s);}
 queue<int>q;for(int x:a[0].go)if(x)q.push(x);
 while(!q.empty()){int u=q.front();q.pop();int v=a[u].link;for(auto &h:a[v].hits)a[u].hits.push_back(h);
 for(int i=0;i<36;i++){int x=a[u].go[i];if(x){a[x].link=a[v].go[i];q.push(x);}else a[u].go[i]=a[v].go[i];}}
 long long files=0;
 while(getline(cin,s)){if(s.size()<4||s[0]!='6'||s[1]!='\t')continue;files++;int u=0;
 for(size_t i=2;i<s.size();i++){int x=idx(s[i]);if(x<0)continue;u=a[u].go[x];for(auto &k:a[u].hits)cout<<k<<'\t'<<s.substr(2)<<'\n';}}
 cerr<<"Files scanned: "<<files<<"\n";return files?0:1;
}