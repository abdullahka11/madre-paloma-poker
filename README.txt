MADRE PALOMA POKER V4

IMPORTANT — run the included supabase.sql once before opening the app.

IPHONE SETUP
1. Open your Supabase project.
2. Open SQL Editor.
3. Paste all contents of supabase.sql.
4. Press Run.
5. Upload every file/folder in this ZIP to Netlify Drop.
6. Open the Netlify link and test Add Player.

FEATURES INCLUDED
- Players: name, phone, IBAN, payment preference and permanent link.
- Named live games.
- Buy-ins default to MINUS.
- Cash Paid option.
- Player requests from permanent player links.
- Admin Accept / Reject.
- Realtime request updates.
- Cash-out and automatic settlement.
- History and lifetime statistics.
- Installable PWA.

SETTLEMENT LOGIC
- Minus buy-ins remain payable.
- Cash Paid buy-ins are already settled.
- “Table Cash” is used automatically as the source of cash already collected.
- Profit/Loss = Cash Out - Total Buy-ins.

SECURITY NOTE
This home-use version uses permissive RLS policies so links work without accounts.
Do not use it for public/commercial deployment. A later version can add admin login and stricter policies.
