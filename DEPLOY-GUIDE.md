# clipkaro ko free hosting par dalna — phone se, step by step

Bro, pehle ek sach baat (Dec 2026 mein check kiya):
- **Hugging Face Spaces**: Docker Space banana ab **free nahi hai** — PRO plan chahiye (~$9/month). Hardware (2 CPU, 16GB RAM) free hai, lekin Docker Space create karne ke liye paid plan lagta hai. Agar kabhi PRO lo toh ye sabse fast free-hardware option hai, steps neeche diye hain.
- **Render (free)**: sach mein free hai, card nahi chahiye. Lekin sirf **0.1 CPU + 512MB RAM** milta hai, 15 minute use na karo toh **so jata hai** (jagne mein ~1 minute), aur clips server restart par **mit jate hain** (phone par save kar lena). Clip banne mein free par kuch minute lag sakte hain. Shuruaat/testing ke liye theek hai.
- **Koyeb**: naye accounts ke liye ab paid plan + card chahiye, free wala band ho gaya hai naye users ke liye.

**Isliye pehla rasta: Render free.** Jab users badhein, tab paid server (Render $7/month ya Hugging Face PRO) par shift karna — code wahi chalega, kuch badalna nahi padega.

---

## Rasta 1: Render free (recommended shuruaat)

Tumhe chahiye: ek GitHub account (tumhara hai) aur Render account (GitHub se login ho jata hai).

1. Phone browser mein **github.com** kholo, login karo.
2. **+** dabao → **New repository** → naam `clipkaro` → **Create repository**.
3. Nayi repo mein **uploading an existing file** link dabao. `clipkaro-standalone.zip` ko phone mein pehle extract karo (Files app mein zip par tap → Extract), phir andar ki **saari files** select karke upload karo (Dockerfile, server.py, static folder, requirements.txt, render.yaml, DEPLOY-GUIDE.md, README.md). **Commit changes** dabao.
   - Dhyaan: `.venv` aur `data` folder upload mat karna (zip mein hain hi nahi).
4. **render.com** kholo → **Get Started** → **GitHub** se sign up/login karo.
5. **New +** → **Web Service** → apni `clipkaro` repo select karo (**Connect**).
6. Settings: Name `clipkaro`, Runtime **Docker**, Instance Type **Free**. Baaki sab default. **Create Web Service** dabao.
7. 5–10 minute build hoga. Upar tumhe link milega jaisa `https://clipkaro-xxxx.onrender.com`.
8. Link kholo — clipkaro app khulna chahiye. Ek chhoti clip bana ke test karo (pehli baar server jagna + download slow ho sakta hai).
9. **Woh link mujhe (Muse ko) bhej do** — main usi link ko APK mein daal ke final APK bana dunga. Phir woh APK kisi ko bhi bhej sakte ho.

### Render free ki limits (sach)
- 15 minute koi use na kare toh so jata hai; pehla user ~1 minute wait karega.
- CPU bohot kam hai — 30s ki clip banne mein kuch minute lag sakte hain.
- Mahine mein 750 free hours + 5GB bandwidth. Zyada users aaye toh bandwidth khatam ho sakti hai.
- Server restart/soने par My clips mit jate hain — clip bante hi phone par save karna hoga.

## Rasta 2: Hugging Face Spaces (agar PRO ho, ~$9/month)

1. **huggingface.co** par account banao, PRO lo.
2. **New Space** → naam `clipkaro` → SDK **Docker** → **Blank** template → CPU Basic (free hardware) → Create.
3. Space ke **Files** tab mein zip ki saari files upload karo (README.md mein Space ki settings pehle se likhi hain).
4. Space build hoga, link milega jaisa `https://<username>-clipkaro.hf.space`. Woh link Muse ko bhej do APK ke liye.
- Fayda: 2 CPU + 16GB RAM — Render free se kaafi fast. 48 ghante use na ho toh sota hai. Disk restart par saaf ho jati hai.

## APK wala step (hosting ke baad)
Hosting ka link milte hi Muse `~/workspace/clipkaro-apk/config.txt` mein woh link daal ke `./build.sh` chala ke final signed APK dega. App update karne par bhi wahi signing key use hogi jo pehle se bani hai — use sambhal ke rakha hai.

## Agar kuch atke
- Build fail ho toh Render ke **Logs** tab ka screenshot Muse ko bhej do.
- App khule lekin clip na bane toh error ka screenshot bhej do — YouTube kabhi-kabhi server ko slow/block karta hai, app khud chhoti quality par retry karta hai.
