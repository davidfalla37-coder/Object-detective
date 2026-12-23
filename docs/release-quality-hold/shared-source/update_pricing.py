#!/usr/bin/env python3
"""Generate a coordinated pricing-only candidate from reviewed 1.30.22 sources."""
import argparse, json, sys
from pathlib import Path

def once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f'Expected one anchor: {old[:100]}')
    return source.replace(old, new, 1)

def price_text(config):
    assert config["currency"] == "GBP"
    monthly, annual = config["monthly_pence"], config["annual_pence"]
    assert type(monthly) is int and type(annual) is int and 0 < monthly < annual < monthly * 12
    gbp = lambda p: f"£{p // 100}.{p % 100:02d}"
    return f"Planned UK pricing: {gbp(monthly)} monthly or {gbp(annual)} annually."

def update_free(free, price):
    free = once(free, "Planned UK pricing: £4.99 monthly or £39.99 annually.", price)
    free = once(free, ">Explore Object Detective Pro</button>", ">Upgrade to Pro — view plans</button>")
    return free

def update_pro(pro, price):
    anchor = '    <section class="tip" aria-labelledby="founding-title">'
    plan = f'''    <section class="tip" aria-labelledby="od-pro-pricing-title">
      <h3 id="od-pro-pricing-title">Object Detective Pro subscription</h3>
      <p id="od-pro-planned-price">{price} Actual prices, renewal terms and eligibility will be supplied by Google Play before purchase.</p>
      <button type="button" class="secondary" id="od-pro-settings-plans" style="width:100%;margin-top:8px">View Pro plans</button>
      <p class="photo-guide" id="od-pro-plan-status" role="status">Subscriptions are not yet enabled in this test. Founding tester access does not require payment.</p>
      <p class="photo-guide">Pro includes up to fifteen photos, advanced reports, repair guidance, collections and selling tools.</p>
    </section>
'''
    pro = once(pro, anchor, plan + anchor)
    anchor = '  showScreen("home");\n})();'
    handler = '''  document.getElementById("od-pro-settings-plans").addEventListener("click",()=>{
    if(window.AndroidPlayCatalogue&&typeof window.AndroidPlayCatalogue.showPlans==="function")window.AndroidPlayCatalogue.showPlans();
    else document.getElementById("od-pro-plan-status").textContent="Google Play plan information is unavailable in this build. No payment has been taken.";
  });
'''
    return once(pro, anchor, handler + anchor)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--free", type=Path, required=True)
    p.add_argument("--pro", type=Path, required=True)
    p.add_argument("--ios", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--config", type=Path, default=Path(__file__).with_name("pricing.json"))
    a=p.parse_args()
    from sync_shared_editions import check, derive_ios
    free, pro, ios = [f.read_bytes().decode("utf-8") for f in (a.free,a.pro,a.ios)]
    check(free, pro, ios)
    price=price_text(json.loads(a.config.read_text()))
    free=update_free(free,price)
    pro=update_pro(pro,price)
    ios=derive_ios(free)
    check(free,pro,ios)
    for name, source in (("free.html",free),("pro.html",pro),("ios.html",ios)):
        assert source.count(price)==1
        assert "Planned UK pricing: £4.99" not in source
        assert "£39.99 annually" not in source
    a.output.mkdir(parents=True,exist_ok=False)
    for name, source in (("free.html",free),("pro.html",pro),("ios.html",ios)):
        (a.output/name).write_bytes(source.encode("utf-8"))
    print("Coordinated source candidate generated; no purchase, deployment or build.")
if __name__=="__main__":
    main()
