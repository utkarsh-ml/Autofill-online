"""Browser tests for the page scanner and writer (no API key or network required)."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

SCRIPT = Path(__file__).resolve().parents[1] / "content.js"

def test():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None, headless=True, args=["--no-sandbox"])
        page = browser.new_page()
        page.set_content("""
        <form id="form">
          <label for="capital">Capital of France?</label><input id="capital">
          <label for="already">Already answered</label><input id="already" value="Keep me">
          <label for="explain">Explain photosynthesis</label><textarea id="explain"></textarea>
          <fieldset><legend>Choose a prime number</legend><label><input type="radio" name="prime" value="4">4</label><label><input type="radio" name="prime" value="7">7</label></fieldset>
          <fieldset><legend>Choose even numbers</legend><label><input type="checkbox" name="even" value="2">2</label><label><input type="checkbox" name="even" value="3">3</label><label><input type="checkbox" name="even" value="4">4</label></fieldset>
          <label for="planet">Largest planet</label><select id="planet"><option value="">Choose</option><option value="j">Jupiter</option><option value="m">Mars</option></select>
          <label for="password">Password</label><input type="password" id="password">
          <label for="phone">Phone number</label><input id="phone" type="text">
          <div role="radiogroup" aria-label="Choose a primary color">
            <div role="radio" aria-checked="false" tabindex="0">Red</div><div role="radio" aria-checked="false" tabindex="0">Brown</div>
          </div>
          <input id="hidden" type="hidden">
          <button type="submit">Submit</button>
        </form>
        <script>
           window.submits=0; document.querySelector('form').addEventListener('submit',e=>{e.preventDefault();window.submits++});
           document.querySelectorAll('[role=radio]').forEach(x=>x.onclick=()=>x.setAttribute('aria-checked','true'));
        </script>
        """)
        page.add_script_tag(path=SCRIPT)
        data=page.evaluate("window.__AutoFillAIV4.scan()")
        assert len(data["fields"])==6,data
        fields=data["fields"]
        vals=["Paris","Plants transform light energy into chemical energy.","o1",["o0","o2"],"o0","o0"]
        answers=[{"id":f["id"],"value":v} for f,v in zip(fields,vals)]
        # unknown ID ignored; stale token rejected
        assert page.evaluate("window.__AutoFillAIV4.fill('invalid',[])")["error"]
        result=page.evaluate("([t,a])=>window.__AutoFillAIV4.fill(t,a)",[data["token"],answers+[{"id":"unknown","value":"no"}]])
        assert result["count"]==6,result
        assert page.locator("#capital").input_value()=="Paris"
        assert page.locator("#already").input_value()=="Keep me"
        assert page.locator("#explain").input_value().startswith("Plants")
        assert page.locator('input[name=prime][value="7"]').is_checked()
        assert page.locator('input[name=even][value="2"]').is_checked()
        assert not page.locator('input[name=even][value="3"]').is_checked()
        assert page.locator('input[name=even][value="4"]').is_checked()
        assert page.locator("#planet").input_value()=="j"
        assert page.locator('[role=radio]').first.get_attribute("aria-checked")=="true"
        assert page.locator("#password").input_value()==""
        assert page.locator("#phone").input_value()==""
        assert page.evaluate("window.submits")==0
        assert page.evaluate("window.__AutoFillAIV4.scan()")["fields"]==[]
        page.set_content('<label for="x">Question</label><input id="x">')
        data=page.evaluate("window.__AutoFillAIV4.scan()")
        page.locator("#x").fill("My answer")
        result=page.evaluate("([t,a])=>window.__AutoFillAIV4.fill(t,a)",[data["token"],[{"id":"f0","value":"Overwrite"}]])
        assert result["count"]==0
        assert page.locator("#x").input_value()=="My answer"
        browser.close()

if __name__=="__main__":
    test()
    print("PASS: browser field detection, filling, sensitive fields, existing data, stale tokens and no submission")
