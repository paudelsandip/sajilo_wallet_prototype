/* =========================================================
   Sajilo Wallet (सजिलो वालेट) — app.js
   Interactive prototype of a digital wallet for Nepal, designed from the
   thesis findings on adoption barriers (infrastructure, digital literacy,
   trust). Plain JavaScript, no framework.

   BACKEND: this version talks to a Flask + SQLite server (app.py).
     api()        – sends a request to the server (section 6b)
     The server stores users, hashed PINs, login history, one-time codes,
     balances and transactions. Sample screens (banks, offers, chat) still
     use the sample data in section 5.

   How it works:
     S        – app state (balance, transactions, language, network …)
     L / t()  – every text in English and Nepali; t('key') picks the language
     SCR      – one function per screen, returns that screen's HTML
     render() – redraws the current screen whenever the state changes
     A        – actions: what each button does (buttons carry data-a="name")
     Payments – every payment type uses one flow:
                setTxn() → review screen → PIN → startProcess() → finish()

   Links to the thesis recommendations:
     R1 weak connectivity  → offline banner, pending status (startProcess/finish)
     R2 simple interface   → Simple Mode (S.simple, guide()), step indicators
     R3 Nepali language    → L dictionary, Nepali digits nd(), lakh format grp()
     R4 digital literacy   → guided steps, help centre, chat support
     R5 trust & support    → verified names, fees before PIN, receipts, pinDone()
     R6 merchants & agents → QR pay (SCR.scan), nearby agents (SCR.agents)
   ========================================================= */
(function () {
  "use strict";

  /* ---------- 1. SETUP ---------- */
  const app = document.getElementById("app");
  const ND = "०१२३४५६७८९";

  /* ---------- 2. TRANSLATIONS (English / Nepali) ---------- */
  const L = {
    greet: ["Namaste, {0}", "नमस्ते, {0}"],
    tagline: ["Your Money, Made Simple.", "तपाईंको पैसा, सजिलो तरिकाले।"],
    brand: ["Sajilo Wallet", "सजिलो वालेट"],
    avail: ["Available balance", "उपलब्ध रकम"],
    hidden: ["Balance hidden", "रकम लुकाइएको"],
    addmoney: ["Add money", "पैसा थप्नुहोस्"],
    wid: ["Wallet ID", "वालेट आईडी"],
    qa_send: ["Send Money", "पैसा पठाउनुहोस्"],
    qa_load: ["Load Money", "पैसा लोड"],
    qa_scan: ["Scan & Pay", "स्क्यान गरी तिर्नुहोस्"],
    qa_bank: ["Bank Transfer", "बैंक ट्रान्सफर"],
    services: ["Services", "सेवाहरू"],
    essential: ["Payments & bills", "भुक्तानी र बिलहरू"],
    seeall: ["See all", "सबै हेर्नुहोस्"],
    recent: ["Recent transactions", "हालका कारोबार"],
    sv_recharge: ["Mobile Recharge", "मोबाइल रिचार्ज"],
    sv_elec: ["Electricity", "बिजुली"],
    sv_water: ["Water", "खानेपानी"],
    sv_internet: ["Internet", "इन्टरनेट"],
    sv_tv: ["TV", "टिभी"],
    sv_ins: ["Insurance", "बीमा"],
    sv_govt: ["Government", "सरकारी भुक्तानी"],
    sv_school: ["School Fees", "शैक्षिक शुल्क"],
    sv_travel: ["Travel", "यात्रा"],
    sv_merchant: ["Merchant Pay", "पसलमा तिर्नुहोस्"],
    sv_rewards: ["Rewards", "पुरस्कार"],
    sv_receive: ["Receive / Request", "पैसा माग्नुहोस्"],
    sv_agents: ["Nearby agents", "नजिकका एजेन्ट"],
    sv_help: ["Help", "सहायता"],
    sv_more: ["All services", "सबै सेवा"],
    nav_home: ["Home", "गृह"],
    nav_services: ["Services", "सेवा"],
    nav_scan: ["Scan", "स्क्यान"],
    nav_history: ["History", "कारोबार"],
    nav_profile: ["Profile", "प्रोफाइल"],
    offers: ["Offers for you", "तपाईंका लागि अफर"],
    tip_t: ["Safety tip", "सुरक्षा सुझाव"],
    tip: [
      "Sajilo staff will never ask for your PIN or OTP. Never share them, even with family.",
      "सजिलोका कर्मचारीले कहिल्यै तपाईंको PIN वा OTP माग्दैनन्। परिवारलाई पनि नदिनुहोस्।",
    ],
    freq: ["Your favourites", "तपाईंका मनपर्ने"],
    simple_try: ["Try Simple Mode", "सजिलो मोड प्रयोग गर्नुहोस्"],
    simple_try2: ["Bigger buttons and step-by-step help.", "ठूला बटन र हरेक चरणमा सहयोग।"],
    simple_on: ["Simple Mode", "सजिलो मोड"],
    simple_off: ["Switch to standard view", "सामान्य दृश्यमा फर्कनुहोस्"],
    simple_send2: ["Send to a person", "अरूलाई पैसा पठाउनुहोस्"],
    simple_load2: ["From your bank", "आफ्नो बैंकबाट"],
    simple_scan2: ["Pay a shop by QR", "QR बाट पसलमा तिर्नुहोस्"],
    simple_rec2: ["NTC or Ncell", "NTC वा Ncell"],
    simple_elec2: ["NEA bill", "विद्युत प्राधिकरणको बिल"],
    simple_hist2: ["See where money went", "पैसा कहाँ गयो हेर्नुहोस्"],
    needhelp: ["Need help? Chat with us", "सहयोग चाहियो? हामीसँग कुरा गर्नुहोस्"],
    st_ok: ["Successful", "सफल"],
    st_pd: ["Pending", "प्रक्रियामा"],
    st_fl: ["Failed", "असफल"],
    today: ["Today", "आज"],
    yesterday: ["Yesterday", "हिजो"],
    // auth
    welcome_t: ["Pay, send and recharge — simply.", "तिर्ने, पठाउने र रिचार्ज — सजिलै।"],
    welcome_s: ["Made for every Nepali.", "हरेक नेपालीका लागि, आफ्नै भाषामा।"],
    choose_lang: ["Choose your language", "भाषा छान्नुहोस्"],
    create: ["Create a new account", "नयाँ खाता खोल्नुहोस्"],
    havelogin: ["I already have an account", "मेरो खाता छ, लगइन गर्छु"],
    login_t: ["Enter your mobile number", "आफ्नो मोबाइल नम्बर लेख्नुहोस्"],
    reg_t: ["Create your account", "खाता खोल्नुहोस्"],
    login_s: [
      "We will send a 6-digit code by SMS to confirm it is you.",
      "तपाईं नै हो भनी पुष्टि गर्न SMS मा ६ अङ्कको कोड पठाउनेछौं।",
    ],
    mobile: ["Mobile number", "मोबाइल नम्बर"],
    e_mobile: [
      "Enter a 10-digit Nepali mobile number starting with 97 or 98.",
      "९७ वा ९८ बाट सुरु हुने १० अङ्कको नम्बर लेख्नुहोस्।",
    ],
    agree: [
      "I agree to the Terms of Service and Privacy Policy",
      "म सेवाका सर्त र गोपनीयता नीति स्वीकार गर्छु",
    ],
    readterms: ["Read terms", "सर्तहरू पढ्नुहोस्"],
    e_agree: ["Please accept the terms to continue.", "अगाडि बढ्न सर्तहरू स्वीकार गर्नुहोस्।"],
    cont: ["Continue", "अगाडि बढ्नुहोस्"],
    otp_t: ["Enter the code", "कोड लेख्नुहोस्"],
    otp_s: ["Sent to +977 {0}", "+९७७ {0} मा पठाइयो"],
    sms_from: ["SMS · SAJILO", "SMS · सजिलो"],
    sms_body: [
      "Your Sajilo Wallet code is {0}. Do not share it with anyone.",
      "तपाईंको सजिलो वालेट कोड {0} हो। कसैलाई नदिनुहोस्।",
    ],
    e_otp: [
      "That code is not right. Check the SMS and try again.",
      "कोड मिलेन। SMS हेरेर फेरि प्रयास गर्नुहोस्।",
    ],
    resend: ["Resend code", "कोड फेरि पठाउनुहोस्"],
    sent_again: ["A new code was sent.", "नयाँ कोड पठाइयो।"],
    verify: ["Verify", "पुष्टि गर्नुहोस्"],
    setpin_t: ["Create your 4-digit PIN", "४ अङ्कको PIN बनाउनुहोस्"],
    setpin2_t: ["Enter the PIN again", "PIN फेरि लेख्नुहोस्"],
    setpin_s: [
      "You will use this PIN to approve every payment. Avoid 1111 or your birth year.",
      "हरेक भुक्तानी स्वीकृत गर्न यो PIN चाहिन्छ। ११११ वा जन्म वर्ष नराख्नुहोस्।",
    ],
    pin_mismatch: ["The PINs did not match. Please start again.", "PIN मिलेन। फेरि सुरु गर्नुहोस्।"],
    prof_t: ["Tell us about you", "आफ्नो बारेमा बताउनुहोस्"],
    fullname: ["Full name (as on citizenship)", "पूरा नाम (नागरिकता अनुसार)"],
    e_name: ["Enter your full name.", "पूरा नाम लेख्नुहोस्।"],
    email: ["Email (optional)", "इमेल (ऐच्छिक)"],
    province: ["Province", "प्रदेश"],
    usebio: ["Unlock with fingerprint", "औंठाछापले खोल्नुहोस्"],
    finish: ["Finish setup", "सेटअप पूरा गर्नुहोस्"],
    welcome_new: [
      "Your wallet is ready. Load money to start.",
      "तपाईंको वालेट तयार भयो। सुरु गर्न पैसा लोड गर्नुहोस्।",
    ],
    welcome_back: ["Welcome back!", "फेरि स्वागत छ!"],
    lock_t: ["Welcome back, {0}", "फेरि स्वागत छ, {0}"],
    lock_s: ["Enter your PIN to open your wallet", "वालेट खोल्न PIN लेख्नुहोस्"],
    forgot: ["Forgot PIN?", "PIN बिर्सनुभयो?"],
    bio: ["Use fingerprint", "औंठाछाप प्रयोग गर्नुहोस्"],
    bio_wait: ["Touch the fingerprint sensor…", "औंठाछाप सेन्सर छुनुहोस्…"],
    expired: [
      "For your safety, your session ended after a period of inactivity.",
      "सुरक्षाका लागि, धेरै बेर प्रयोग नभएकोले सत्र बन्द भयो।",
    ],
    pin_wrong: ["Wrong PIN. {0} tries left.", "PIN मिलेन। अझै {0} पटक प्रयास गर्न सकिन्छ।"],
    pin_locked: [
      "Too many wrong tries. Wait 30 seconds and try again.",
      "धेरै पटक गलत भयो। ३० सेकेन्ड पर्खेर फेरि प्रयास गर्नुहोस्।",
    ],
    terms_t: ["Terms and privacy, in short", "सर्त र गोपनीयता, छोटकरीमा"],
    terms_b: [
      "• We keep your money in a licensed settlement bank account.\n• We use your name and number only to run your wallet and stop fraud.\n• We never sell your data.\n• You can close your account at any time from Profile.",
      "• तपाईंको पैसा इजाजतप्राप्त बैंक खातामा सुरक्षित रहन्छ।\n• नाम र नम्बर वालेट चलाउन र ठगी रोक्न मात्र प्रयोग हुन्छ।\n• हामी तपाईंको डाटा बेच्दैनौं।\n• प्रोफाइलबाट जुनसुकै बेला खाता बन्द गर्न सकिन्छ।",
    ],
    gotit: ["Got it", "बुझें"],
    // steps / guides
    step: ["Step {0} of {1}", "चरण {0} / {1}"],
    s_recip: ["Choose who gets the money", "कसलाई पठाउने छान्नुहोस्"],
    s_amt: ["Enter the amount", "रकम लेख्नुहोस्"],
    s_verify: ["Check and confirm", "जाँच गरी पुष्टि गर्नुहोस्"],
    s_pin: ["Approve with PIN", "PIN ले स्वीकृत गर्नुहोस्"],
    g_recip: [
      "Tap a name, or type their mobile number. We will show the registered name so you can check it.",
      "नाममा थिच्नुहोस्, वा मोबाइल नम्बर लेख्नुहोस्। दर्ता भएको नाम देखाउनेछौं, जाँच गर्नुहोस्।",
    ],
    g_amt: [
      "Type the amount with the number buttons. You can still cancel on the next screen.",
      "नम्बर बटनले रकम लेख्नुहोस्। अर्को पेजमा पनि रद्द गर्न सकिन्छ।",
    ],
    g_rev: [
      "Read the name and amount slowly. Money is sent only after you enter your PIN.",
      "नाम र रकम ध्यान दिएर पढ्नुहोस्। PIN हालेपछि मात्र पैसा जान्छ।",
    ],
    // send
    send_t: ["Send money", "पैसा पठाउनुहोस्"],
    search_rec: ["Name, mobile number or wallet ID", "नाम, मोबाइल नम्बर वा वालेट आईडी"],
    favs: ["Favourites", "मनपर्ने"],
    recents: ["Recent", "हालै"],
    contacts: ["Contacts", "सम्पर्कहरू"],
    sendto: ["Send to {0}", "{0} मा पठाउनुहोस्"],
    regname: ["Registered name: {0}", "दर्ता नाम: {0}"],
    notfound: [
      "No Sajilo account uses this number. Check it, or invite them.",
      "यो नम्बरमा सजिलो खाता छैन। नम्बर जाँच्नुहोस् वा निम्तो पठाउनुहोस्।",
    ],
    noresult: [
      "No match. Type a full 10-digit mobile number.",
      "मिलेन। पूरा १० अङ्कको मोबाइल नम्बर लेख्नुहोस्।",
    ],
    invite: ["Invite by SMS", "SMS बाट निम्तो"],
    invited: ["Invite copied. Paste it in SMS or Viber.", "निम्तो कपी भयो। SMS वा भाइबरमा टाँस्नुहोस्।"],
    amount: ["Amount", "रकम"],
    availx: ["Available: {0}", "उपलब्ध: {0}"],
    remarks: ["Remarks (optional)", "टिप्पणी (ऐच्छिक)"],
    remarks_ph: ["e.g. rent for Mangsir", "जस्तै: मंसिरको भाडा"],
    purpose: ["Purpose", "उद्देश्य"],
    pp_personal: ["Personal use", "व्यक्तिगत"],
    pp_family: ["Family expenses", "पारिवारिक खर्च"],
    pp_bill: ["Bill sharing", "बिल बाँडफाँट"],
    pp_lend: ["Lend or repay", "सापटी / फिर्ता"],
    e_low: [
      "Not enough balance. Load money or enter a smaller amount.",
      "रकम पुगेन। पैसा लोड गर्नुहोस् वा थोरै रकम लेख्नुहोस्।",
    ],
    e_limit: ["The most you can send at once is {0}.", "एक पटकमा बढीमा {0} पठाउन सकिन्छ।"],
    e_min: ["Enter at least {0}.", "कम्तीमा {0} लेख्नुहोस्।"],
    // review
    review: ["Review payment", "भुक्तानी जाँच्नुहोस्"],
    to: ["To", "प्राप्तकर्ता"],
    verified: ["Verified", "प्रमाणित"],
    fee: ["Service fee", "सेवा शुल्क"],
    free: ["Free", "निःशुल्क"],
    total: ["Total", "जम्मा"],
    from: ["Paid from", "भुक्तानी स्रोत"],
    walletbal: ["Sajilo balance", "सजिलो वालेट रकम"],
    confirm_pay: ["Confirm and enter PIN", "पुष्टि गरी PIN हाल्नुहोस्"],
    cancel: ["Cancel", "रद्द गर्नुहोस्"],
    rev_note: [
      "Check the name. Payments can't be pulled back once they succeed.",
      "नाम जाँच्नुहोस्। सफल भएपछि भुक्तानी फिर्ता लिन मिल्दैन।",
    ],
    pin_t: ["Enter your PIN", "PIN लेख्नुहोस्"],
    pin_s: ["To approve {0}", "{0} स्वीकृत गर्न"],
    proc: ["Processing your payment", "भुक्तानी हुँदैछ"],
    proc_s: ["Please don't close the app or press back.", "एप बन्द नगर्नुहोस्, पछाडि नथिच्नुहोस्।"],
    proc_slow: [
      "The network is slow. This may take a little longer.",
      "नेटवर्क ढिलो छ। अलि बढी समय लाग्न सक्छ।",
    ],
    r_ok: ["Payment successful", "भुक्तानी सफल भयो"],
    r_load: ["Money loaded", "पैसा लोड भयो"],
    r_pd: ["Payment is pending", "भुक्तानी प्रक्रियामा छ"],
    r_fl: ["Payment failed", "भुक्तानी असफल भयो"],
    pd_msg: [
      "Your bank or the provider has not confirmed yet. Do not pay again. We will update the status within 15 minutes, and refund automatically if it fails.",
      "बैंक वा सेवा प्रदायकले अझै पुष्टि गरेको छैन। फेरि नतिर्नुहोस्। १५ मिनेटभित्र स्थिति अपडेट हुन्छ, असफल भए पैसा आफैं फिर्ता हुन्छ।",
    ],
    txid: ["Transaction ID", "कारोबार आईडी"],
    datetime: ["Date and time", "मिति र समय"],
    status: ["Status", "स्थिति"],
    receipt: ["View receipt", "रसिद हेर्नुहोस्"],
    share: ["Share", "सेयर"],
    done: ["Back to home", "गृहमा फर्कनुहोस्"],
    shared: [
      "Receipt copied. Paste it in Viber, WhatsApp or SMS.",
      "रसिद कपी भयो। भाइबर, ह्वाट्सएप वा SMS मा टाँस्नुहोस्।",
    ],
    copied: ["Copied", "कपी भयो"],
    // offline
    off_t: ["You are offline", "इन्टरनेट छैन"],
    off_b: [
      "Nothing was charged. Connect to mobile data or Wi-Fi, then try again. You can still see your balance and history.",
      "कुनै पैसा काटिएको छैन। मोबाइल डाटा वा वाइफाइ जोडेर फेरि प्रयास गर्नुहोस्। रकम र कारोबार भने हेर्न सकिन्छ।",
    ],
    net_off: [
      "No internet. Payments are paused, nothing will be charged.",
      "इन्टरनेट छैन। भुक्तानी रोकिएको छ, पैसा काटिँदैन।",
    ],
    net_slow: [
      "Slow network. Payments may take longer — don't pay twice.",
      "नेटवर्क ढिलो छ। भुक्तानीमा समय लाग्न सक्छ — दुई पटक नतिर्नुहोस्।",
    ],
    ok: ["OK", "ठीक छ"],
    // receive
    recv_t: ["Receive money", "पैसा लिनुहोस्"],
    recv_s: ["Show this QR or share your wallet ID", "यो QR देखाउनुहोस् वा वालेट आईडी सेयर गर्नुहोस्"],
    addamt: ["Ask for a set amount (optional)", "निश्चित रकम माग्नुहोस् (ऐच्छिक)"],
    copyid: ["Copy wallet ID", "वालेट आईडी कपी"],
    shareqr: ["Share QR", "QR सेयर"],
    request: ["Request money", "पैसा माग्नुहोस्"],
    qrsave: [
      "Take a screenshot to save your QR and print it for your shop.",
      "QR सुरक्षित गर्न स्क्रिनसट लिनुहोस् र पसलका लागि प्रिन्ट गर्नुहोस्।",
    ],
    req_t: ["Request money", "पैसा माग्नुहोस्"],
    req_from: ["Ask from", "कोसँग माग्ने"],
    req_note: ["Note", "टिप्पणी"],
    req_send: ["Send request", "अनुरोध पठाउनुहोस्"],
    req_done: [
      "Request sent to {0}. They will get a notification.",
      "{0} लाई अनुरोध पठाइयो। उहाँले सूचना पाउनुहुनेछ।",
    ],
    e_pick: ["Choose a person first.", "पहिले व्यक्ति छान्नुहोस्।"],
    // scan
    scan_t: ["Scan & Pay", "स्क्यान गरी तिर्नुहोस्"],
    scan_c: ["Hold the QR inside the frame", "QR लाई फ्रेमभित्र राख्नुहोस्"],
    scan_demo: [
      "Camera isn't available in this preview. Tap a sample QR below to try the flow.",
      "यो प्रिभ्युमा क्यामेरा चल्दैन। तलको नमुना QR थिचेर प्रयास गर्नुहोस्।",
    ],
    sample_qr: ["Sample shop QR codes", "नमुना पसल QR"],
    gallery: ["Upload QR from gallery", "ग्यालरीबाट QR"],
    myqr: ["My QR", "मेरो QR"],
    flash: ["Flashlight", "टर्च"],
    readimg: ["QR read from your photo.", "फोटोबाट QR पढियो।"],
    merchant: ["Merchant", "पसल"],
    vmerchant: ["Verified merchant", "प्रमाणित पसल"],
    mid: ["Merchant ID", "पसल आईडी"],
    pay_shop: ["Pay {0}", "{0} लाई तिर्नुहोस्"],
    // load
    load_t: ["Load money", "पैसा लोड गर्नुहोस्"],
    load_from: ["Load from", "कहाँबाट"],
    linkbank: ["Link a bank account", "बैंक खाता जोड्नुहोस्"],
    nolinked: [
      "No bank linked yet. Link one to load money in seconds.",
      "अहिलेसम्म बैंक जोडिएको छैन। जोडेपछि केही सेकेन्डमै पैसा लोड हुन्छ।",
    ],
    load_note: [
      "Free. Usually arrives instantly. Your bank may send an OTP.",
      "निःशुल्क। प्रायः तुरुन्तै आउँछ। बैंकले OTP पठाउन सक्छ।",
    ],
    other_ways: ["Other ways to load", "लोड गर्ने अन्य तरिका"],
    way_mb: ["From your bank's mobile app", "बैंकको मोबाइल एपबाट"],
    way_mb2: [
      'Choose "Wallet load" → Sajilo Wallet → your number.',
      '"वालेट लोड" → सजिलो वालेट → आफ्नो नम्बर छान्नुहोस्।',
    ],
    way_agent: ["Cash at a nearby agent", "नजिकको एजेन्टमा नगद"],
    way_agent2: [
      "Give cash and your number. You get an SMS when it arrives.",
      "नगद र नम्बर दिनुहोस्। पैसा आएपछि SMS आउँछ।",
    ],
    linkbank_t: ["Link bank account", "बैंक खाता जोड्नुहोस्"],
    accno: ["Account number", "खाता नम्बर"],
    e_acc: ["Account number should be 10–20 digits.", "खाता नम्बर १० देखि २० अङ्कको हुनुपर्छ।"],
    bankmob: ["Mobile number registered at the bank", "बैंकमा दर्ता भएको मोबाइल नम्बर"],
    linked_ok: ["{0} linked.", "{0} जोडियो।"],
    bank_otp: ["Your bank will send an OTP. Demo code: 246810", "बैंकले OTP पठाउनेछ। डेमो कोड: २४६८१०"],
    // bank transfer
    bank_t: ["Bank transfer", "बैंक ट्रान्सफर"],
    choosebank: ["Choose bank", "बैंक छान्नुहोस्"],
    searchbank: ["Search bank", "बैंक खोज्नुहोस्"],
    accname: ["Account holder name", "खातावालाको नाम"],
    e_accname: ["Enter the name on the bank account.", "बैंक खातामा भएको नाम लेख्नुहोस्।"],
    checkacc: ["Check account", "खाता जाँच्नुहोस्"],
    acc_ok: ["Account found: {0}", "खाता भेटियो: {0}"],
    acc_bad: [
      "This account was not found at {0}. Check the number.",
      "{0} मा यो खाता भेटिएन। नम्बर जाँच्नुहोस्।",
    ],
    fee_bank: ["Fee: {0} for transfers up to {1}", "शुल्क: {1} सम्मको ट्रान्सफरमा {0}"],
    // recharge
    rc_t: ["Mobile recharge", "मोबाइल रिचार्ज"],
    mynum: ["My number", "मेरो नम्बर"],
    detected: ["{0} detected", "{0} पहिचान भयो"],
    unsupported: [
      "This operator isn't supported yet. NTC and Ncell numbers only.",
      "यो कम्पनी अहिले उपलब्ध छैन। NTC र Ncell मात्र।",
    ],
    topup: ["Top-up", "टपअप"],
    data: ["Data", "डाटा"],
    voice: ["Voice", "भ्वाइस"],
    other_amt: ["Other amount", "अन्य रकम"],
    valid: ["valid {0} days", "{0} दिन चल्ने"],
    rc_hist: ["Recent recharges", "हालैका रिचार्ज"],
    // bills
    bills_t: ["{0} payment", "{0} भुक्तानी"],
    chooseprov: ["Choose provider", "सेवा प्रदायक छान्नुहोस्"],
    f_counter: ["NEA counter", "विद्युत कार्यालय (काउन्टर)"],
    f_scno: ["SC No. (on your bill)", "एससी नम्बर (बिलमा भएको)"],
    f_custid: ["Customer ID", "ग्राहक आईडी"],
    f_branch: ["KUKL branch", "शाखा"],
    f_custno: ["Customer number", "ग्राहक नम्बर"],
    f_username: ["Username or customer ID", "युजरनेम वा ग्राहक आईडी"],
    f_casid: ["CAS ID / Chip ID", "CAS आईडी / चिप आईडी"],
    f_ref: ["Voucher or reference number", "भौचर वा सन्दर्भ नम्बर"],
    f_inst: ["School or college name", "विद्यालय वा कलेजको नाम"],
    f_student: ["Student ID / Roll no.", "विद्यार्थी आईडी / रोल नं."],
    f_policy: ["Policy number", "पोलिसी नम्बर"],
    e_fld: ["Please check this field.", "यो जानकारी जाँच्नुहोस्।"],
    checkbill: ["Check bill", "बिल हेर्नुहोस्"],
    checking: ["Getting your bill…", "बिल ल्याउँदै…"],
    billfor: ["Bill details", "बिलको विवरण"],
    cust: ["Customer", "ग्राहक"],
    period: ["Bill period", "बिल अवधि"],
    due: ["Due date", "तिर्ने अन्तिम मिति"],
    latefee: [
      "Pay before the due date to avoid a late fee.",
      "ढिलो शुल्कबाट बच्न अन्तिम मितिअघि तिर्नुहोस्।",
    ],
    paybill: ["Pay {0}", "{0} तिर्नुहोस्"],
    unavail_t: ["{0} is under maintenance", "{0} मर्मतमा छ"],
    unavail_b: [
      "Payments to this provider are paused. Nothing was charged. Please try again after 2:00 PM.",
      "यो सेवा प्रदायकमा भुक्तानी रोकिएको छ। पैसा काटिएको छैन। दिउँसो २ बजेपछि फेरि प्रयास गर्नुहोस्।",
    ],
    plan: ["Plan", "प्लान"],
    // bus
    bus_t: ["Bus tickets", "बस टिकट"],
    fromc: ["From", "कहाँबाट"],
    toc: ["To", "कहाँसम्म"],
    date: ["Date", "मिति"],
    seats: ["Seats", "सिट"],
    findbus: ["Find buses", "बस खोज्नुहोस्"],
    dep: ["Departs {0}", "{0} मा छुट्छ"],
    perseat: ["per seat", "प्रति सिट"],
    e_same: ["Choose different places.", "फरक ठाउँ छान्नुहोस्।"],
    tomorrow: ["Tomorrow", "भोलि"],
    // history
    hist_t: ["Transactions", "कारोबार"],
    search_tx: ["Search name, ID or amount", "नाम, आईडी वा रकम खोज्नुहोस्"],
    f_all: ["All", "सबै"],
    f_in: ["Received", "आएको"],
    f_out: ["Sent", "पठाएको"],
    f_pay: ["Payments", "भुक्तानी"],
    f_rc: ["Recharge", "रिचार्ज"],
    f_bank: ["Bank", "बैंक"],
    anytime: ["Any time", "जुनसुकै बेला"],
    d7: ["Last 7 days", "पछिल्लो ७ दिन"],
    thismonth: ["This month", "यो महिना"],
    in_m: ["Money in", "आएको रकम"],
    out_m: ["Money out", "गएको रकम"],
    notx: ["No transactions match these filters.", "यी फिल्टरमा कुनै कारोबार छैन।"],
    notx_new: [
      "No transactions yet. Load money to make your first payment.",
      "अहिलेसम्म कुनै कारोबार छैन। पहिलो भुक्तानीका लागि पैसा लोड गर्नुहोस्।",
    ],
    clearf: ["Clear filters", "फिल्टर हटाउनुहोस्"],
    detail: ["Transaction details", "कारोबार विवरण"],
    method: ["Payment method", "भुक्तानी माध्यम"],
    report: ["Report an issue", "समस्या रिपोर्ट गर्नुहोस्"],
    checkst: ["Check status now", "स्थिति अहिले जाँच्नुहोस्"],
    stchecking: ["Checking with the provider…", "सेवा प्रदायकसँग जाँच्दै…"],
    srv_network: ["Cannot reach the server. Check your internet and try again.", "सर्भरसम्म पुग्न सकिएन। इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।"],
    srv_not_registered: ["This number has no Sajilo Wallet account. Create a new account.", "यो नम्बरमा सजिलो वालेट खाता छैन। नयाँ खाता खोल्नुहोस्।"],
    srv_already_registered: ["This number already has an account. Please log in.", "यो नम्बरमा पहिल्यै खाता छ। लगइन गर्नुहोस्।"],
    srv_low_balance: ["Not enough balance for this payment.", "यो भुक्तानीका लागि पर्याप्त रकम छैन।"],
    srv_failed: ["Something went wrong. Nothing was charged. Please try again.", "केही समस्या भयो। पैसा काटिएन। फेरि प्रयास गर्नुहोस्।"],
    srv_unverified: ["Not a Sajilo Wallet user. Check the number before you pay.", "सजिलो वालेट प्रयोगकर्ता होइन। तिर्नुअघि नम्बर जाँच्नुहोस्।"],
    srv_use_pin: ["Please enter your PIN the first time on this phone.", "यो फोनमा पहिलो पटक PIN हाल्नुहोस्।"],
    srv_reset: ["Your demo data was reset.", "डेमो डाटा रिसेट भयो।"],
    stnow: ["Confirmed. The payment is now successful.", "पुष्टि भयो। भुक्तानी सफल भयो।"],
    copytext: ["Copy receipt", "रसिद कपी"],
    rc_note: [
      "Downloads are off in this preview. Copy the receipt or take a screenshot.",
      "यो प्रिभ्युमा डाउनलोड बन्द छ। रसिद कपी गर्नुहोस् वा स्क्रिनसट लिनुहोस्।",
    ],
    refunded: ["Money was not deducted.", "पैसा काटिएको छैन।"],
    reason: ["Reason", "कारण"],
    // rewards
    rw_t: ["Rewards", "पुरस्कार"],
    points: ["Reward points", "पुरस्कार अंक"],
    pts_s: ["You earn 1 point for every Rs. 100 you pay.", "हरेक रु. १०० भुक्तानीमा १ अंक पाउनुहुन्छ।"],
    redeem: ["Redeem 500 points for {0}", "५०० अंकमा {0} लिनुहोस्"],
    redeemed: ["{0} added to your balance.", "{0} तपाईंको रकममा थपियो।"],
    need500: ["Collect 500 points to redeem.", "साट्न ५०० अंक चाहिन्छ।"],
    rw_offers: ["Offers", "अफर"],
    rw_ref: ["Refer", "निम्तो"],
    rw_hist: ["History", "इतिहास"],
    activate: ["Activate", "सक्रिय गर्नुहोस्"],
    active: ["Active", "सक्रिय"],
    offer_on: [
      "Offer activated. It applies automatically when you pay.",
      "अफर सक्रिय भयो। तिर्दा आफैं लागू हुन्छ।",
    ],
    o1: ["5% cashback on NEA bills", "बिजुली बिलमा ५% क्यासब्याक"],
    o1s: ["Up to Rs. 50 · till Poush 15", "बढीमा रु. ५० · पुस १५ सम्म"],
    o2: ["Rs. 20 back on your first data pack", "पहिलो डाटा प्याकमा रु. २० फिर्ता"],
    o2s: ["NTC or Ncell · once a month", "NTC वा Ncell · महिनामा एक पटक"],
    o3: ["Rs. 100 for each friend you invite", "हरेक साथीलाई निम्तोमा रु. १००"],
    o3s: ["When they finish KYC", "उहाँले KYC पूरा गरेपछि"],
    o4: ["10% off bus tickets", "बस टिकटमा १०% छुट"],
    o4s: ["Weekdays · up to Rs. 150", "आइतदेखि बिहीसम्म · बढीमा रु. १५०"],
    refcode: ["Your invite code", "तपाईंको निम्तो कोड"],
    ref_steps: [
      "1. Share your code.  2. Your friend signs up and finishes KYC.  3. You both get Rs. 100.",
      "१. कोड सेयर गर्नुहोस्।  २. साथीले खाता खोली KYC पूरा गर्छन्।  ३. दुवैले रु. १०० पाउनुहुन्छ।",
    ],
    copycode: ["Copy invite message", "निम्तो सन्देश कपी"],
    earned: ["Earned", "कमाएको"],
    spent: ["Redeemed", "साटेको"],
    // profile
    prof: ["Profile", "प्रोफाइल"],
    kyc_ok: ["KYC verified", "KYC प्रमाणित"],
    kyc_no: ["KYC not done", "KYC बाँकी"],
    kyc_rev: ["KYC under review", "KYC जाँच हुँदै"],
    dokyc: ["Complete KYC to raise your limits", "सीमा बढाउन KYC पूरा गर्नुहोस्"],
    acct: ["Account", "खाता"],
    personal: ["Personal information", "व्यक्तिगत जानकारी"],
    linked: ["Linked bank accounts", "जोडिएका बैंक खाता"],
    saved: ["Saved recipients", "सुरक्षित प्राप्तकर्ता"],
    favsv: ["Favourite services", "मनपर्ने सेवा"],
    limits: ["Transaction limits", "कारोबार सीमा"],
    prefs: ["Preferences", "सेटिङ"],
    language: ["Language", "भाषा"],
    notifs: ["Notifications", "सूचनाहरू"],
    simple_d: [
      "Bigger text and buttons, only key services, step-by-step help",
      "ठूलो अक्षर र बटन, मुख्य सेवा मात्र, हरेक चरणमा सहयोग",
    ],
    security: ["Security center", "सुरक्षा केन्द्र"],
    help: ["Help and support", "सहायता"],
    lockapp: ["Lock app", "एप लक गर्नुहोस्"],
    save: ["Save changes", "परिवर्तन सुरक्षित गर्नुहोस्"],
    savedok: ["Saved.", "सुरक्षित भयो।"],
    address: ["Address", "ठेगाना"],
    lim_send: ["Send to wallets", "वालेटमा पठाउने"],
    lim_bank: ["Bank transfer", "बैंक ट्रान्सफर"],
    lim_load: ["Load money", "पैसा लोड"],
    perday: ["{0} per day", "दैनिक {0}"],
    permonth: ["{0} per month", "मासिक {0}"],
    lim_note: [
      "Limits follow Nepal Rastra Bank rules for verified (KYC) wallets.",
      "सीमा नेपाल राष्ट्र बैंकको नियम अनुसार प्रमाणित (KYC) वालेटका लागि हो।",
    ],
    usedtoday: ["Used today: {0}", "आज प्रयोग: {0}"],
    n_tx: ["Payment alerts", "भुक्तानी सूचना"],
    n_offers: ["Offers and cashback", "अफर र क्यासब्याक"],
    n_bill: ["Bill reminders", "बिल सम्झना"],
    n_sms: ["SMS backup when offline", "इन्टरनेट नहुँदा SMS सूचना"],
    kyc_t: ["Complete KYC", "KYC पूरा गर्नुहोस्"],
    doctype: ["Document type", "कागजातको प्रकार"],
    cit: ["Citizenship", "नागरिकता"],
    nid: ["National ID", "राष्ट्रिय परिचयपत्र"],
    pass: ["Passport", "राहदानी"],
    docno: ["Document number", "कागजात नम्बर"],
    docphoto: ["Photo of the document (front)", "कागजातको फोटो (अगाडि)"],
    submit: ["Submit", "पेस गर्नुहोस्"],
    kyc_sent: [
      "Submitted. We usually verify within 24 hours.",
      "पेस भयो। प्रायः २४ घण्टाभित्र प्रमाणित हुन्छ।",
    ],
    e_photo: ["Add a photo of the document.", "कागजातको फोटो थप्नुहोस्।"],
    unlink: ["Remove", "हटाउनुहोस्"],
    unlinked: ["Bank account removed.", "बैंक खाता हटाइयो।"],
    // security
    sec_ok: ["Your account is well protected", "तपाईंको खाता सुरक्षित छ"],
    sec_s: [
      "PIN on every payment · fingerprint on · 1 trusted device",
      "हरेक भुक्तानीमा PIN · औंठाछाप सक्रिय · १ विश्वसनीय उपकरण",
    ],
    chpin: ["Change PIN", "PIN परिवर्तन"],
    biolog: ["Fingerprint unlock", "औंठाछापले खोल्ने"],
    txpin: ["PIN for every payment", "हरेक भुक्तानीमा PIN"],
    txpin_s: ["Always on for your safety", "सुरक्षाका लागि सधैं सक्रिय"],
    hidebal: ["Hide balance on home", "गृहमा रकम लुकाउने"],
    logins: ["Login history", "लगइन इतिहास"],
    devices: ["Devices", "उपकरणहरू"],
    privacy: ["Privacy settings", "गोपनीयता सेटिङ"],
    fraud: ["How to spot fraud", "ठगी कसरी चिन्ने"],
    suspicious: ["Report suspicious activity", "शंकास्पद गतिविधि रिपोर्ट"],
    freeze: ["Freeze my wallet", "मेरो वालेट रोक्नुहोस्"],
    unfreeze: ["Unfreeze wallet", "वालेट खोल्नुहोस्"],
    freeze_t: ["Freeze your wallet?", "वालेट रोक्ने हो?"],
    freeze_b: [
      "All payments will stop until you unfreeze it. Money coming in still arrives. Use this if your phone is lost or you think someone knows your PIN.",
      "नखोलेसम्म सबै भुक्तानी रोकिन्छ। आउने पैसा भने आउँछ। फोन हराएमा वा कसैले PIN थाहा पाएको शंका भएमा प्रयोग गर्नुहोस्।",
    ],
    frozen_ok: ["Wallet frozen. Payments are stopped.", "वालेट रोकियो। भुक्तानी बन्द छ।"],
    unfrozen_ok: ["Wallet active again.", "वालेट फेरि सक्रिय भयो।"],
    frozen_msg: [
      "Your wallet is frozen, so payments are stopped. Unfreeze it in Security center.",
      "वालेट रोकिएकोले भुक्तानी बन्द छ। सुरक्षा केन्द्रबाट खोल्नुहोस्।",
    ],
    thisdev: ["This phone", "यो फोन"],
    removed: ["Device signed out.", "उपकरण लगआउट भयो।"],
    oldpin: ["Enter your current PIN", "हालको PIN लेख्नुहोस्"],
    newpin: ["Enter a new PIN", "नयाँ PIN लेख्नुहोस्"],
    newpin2: ["Confirm the new PIN", "नयाँ PIN पुष्टि गर्नुहोस्"],
    pin_changed: ["PIN changed.", "PIN परिवर्तन भयो।"],
    pv_find: ["Let contacts find me by number", "नम्बरबाट सम्पर्कहरूले खोज्न सकून्"],
    pv_name: ["Show my full name to people paying me", "तिर्नेलाई पूरा नाम देखाउने"],
    pv_mkt: ["Offers by SMS", "SMS मा अफर"],
    fr1: [
      "Sajilo never asks for your PIN, OTP or password — not by phone, SMS or Viber.",
      "सजिलोले फोन, SMS वा भाइबरबाट कहिल्यै PIN, OTP वा पासवर्ड माग्दैन।",
    ],
    fr2: [
      '"You won a prize, pay a fee first" is always a scam.',
      '"चिट्ठा पर्‍यो, पहिले शुल्क तिर्नुहोस्" भन्ने सधैं ठगी हो।',
    ],
    fr3: [
      "Check the name on the confirm screen before entering your PIN.",
      "PIN हाल्नुअघि पुष्टि पेजमा नाम जाँच्नुहोस्।",
    ],
    fr4: [
      'Someone sent money "by mistake" and asks it back? Report it — don\'t send it yourself.',
      'कसैले "गल्तीले" पैसा पठायो र फिर्ता माग्यो? आफैं नपठाई रिपोर्ट गर्नुहोस्।',
    ],
    // help
    help_t: ["Help and support", "सहायता"],
    searchhelp: ["Search help", "सहायता खोज्नुहोस्"],
    chat: ["Chat with support", "सहायतासँग कुरा"],
    reporttx: ["Report a transaction", "कारोबार रिपोर्ट"],
    reportfr: ["Report fraud", "ठगी रिपोर्ट"],
    lost: ["Lost phone", "फोन हरायो"],
    recovery: ["Account recovery", "खाता फिर्ता"],
    callback: ["Request a call back", "फोन गर्न अनुरोध"],
    cb_ok: ["We will call +977 {0} within 30 minutes.", "३० मिनेटभित्र +९७७ {0} मा फोन गर्नेछौं।"],
    faq: ["Common questions", "सोधिने प्रश्न"],
    nofaq: [
      "No answer found. Try chat — a person will help.",
      "उत्तर भेटिएन। च्याट गर्नुहोस् — मान्छेले मद्दत गर्नुहुन्छ।",
    ],
    q1: ["My payment is pending. Should I pay again?", "भुक्तानी प्रक्रियामा छ। फेरि तिर्ने?"],
    a1: [
      "No. Pending means the bank or provider hasn't confirmed yet. It updates within 15 minutes, and failed payments are refunded automatically.",
      "होइन। बैंक वा प्रदायकले पुष्टि गरेको छैन भन्ने हो। १५ मिनेटभित्र अपडेट हुन्छ, असफल भए आफैं फिर्ता हुन्छ।",
    ],
    q2: ["Are there fees?", "शुल्क लाग्छ?"],
    a2: [
      "Sending to wallets, loading money and bill payments are free. Bank transfers cost Rs. 10 up to Rs. 50,000. Every fee is shown before you enter your PIN.",
      "वालेटमा पठाउन, पैसा लोड र बिल भुक्तानी निःशुल्क छ। बैंक ट्रान्सफरमा रु. ५०,००० सम्म रु. १० लाग्छ। हरेक शुल्क PIN हाल्नुअघि देखिन्छ।",
    ],
    q3: ["I sent money to the wrong person.", "गलत व्यक्तिलाई पैसा गयो।"],
    a3: [
      'Open the transaction and tap "Report an issue". We contact the receiver. Act within 24 hours for the best chance.',
      'कारोबार खोलेर "समस्या रिपोर्ट" थिच्नुहोस्। हामी प्राप्तकर्तालाई सम्पर्क गर्छौं। २४ घण्टाभित्र गर्नुभयो भने सम्भावना बढी हुन्छ।',
    ],
    q4: ["What is KYC and why do I need it?", "KYC के हो र किन चाहिन्छ?"],
    a4: [
      "KYC confirms who you are using your citizenship or National ID. It is required by Nepal Rastra Bank and raises your limits.",
      "KYC ले नागरिकता वा राष्ट्रिय परिचयपत्रबाट तपाईं को हो पुष्टि गर्छ। राष्ट्र बैंकको नियम हो र सीमा बढाउँछ।",
    ],
    q5: ["Can I use the app with weak internet?", "कमजोर इन्टरनेटमा चल्छ?"],
    a5: [
      "Yes. The app uses very little data. If the network drops during a payment, wait for the status — you will never be charged twice.",
      "चल्छ। एपले धेरै थोरै डाटा खान्छ। भुक्तानीको बेला नेट गयो भने स्थिति पर्खनुहोस् — दुई पटक पैसा काटिँदैन।",
    ],
    q6: ["I forgot my PIN.", "PIN बिर्सें।"],
    a6: [
      'On the PIN screen tap "Forgot PIN?". We send an OTP to your registered number and you set a new PIN.',
      'PIN पेजमा "PIN बिर्सनुभयो?" थिच्नुहोस्। दर्ता नम्बरमा OTP आउँछ र नयाँ PIN बनाउनुहोस्।',
    ],
    chat_hi: ["Namaste! I'm Sajilo support. How can I help?", "नमस्ते! म सजिलो सहायता हुँ। के सहयोग गरूँ?"],
    chat_ph: ["Type your message", "सन्देश लेख्नुहोस्"],
    sendmsg: ["Send", "पठाउनुहोस्"],
    cq1: ["Payment pending", "भुक्तानी अड्कियो"],
    cq2: ["Wrong recipient", "गलत व्यक्तिलाई गयो"],
    cq3: ["Talk to a person", "मान्छेसँग कुरा"],
    cb1: [
      "Pending payments update within 15 minutes. Please don't pay again — failed ones are refunded automatically.",
      "प्रक्रियामा रहेको भुक्तानी १५ मिनेटभित्र अपडेट हुन्छ। फेरि नतिर्नुहोस् — असफल भए आफैं फिर्ता हुन्छ।",
    ],
    cb2: [
      'Sorry about that. Open the transaction and tap "Report an issue", or tell me the transaction ID here.',
      'माफ गर्नुहोस्। कारोबार खोलेर "समस्या रिपोर्ट" थिच्नुहोस्, वा यहाँ कारोबार आईडी लेख्नुहोस्।',
    ],
    cb3: [
      "Connecting you to an agent. Ticket {0} created. Average wait: 3 minutes.",
      "एजेन्टसँग जोड्दैछौं। टिकट {0} बन्यो। औसत पर्खाइ: ३ मिनेट।",
    ],
    rep_t: ["Report an issue", "समस्या रिपोर्ट गर्नुहोस्"],
    rep_which: ["Which transaction?", "कुन कारोबार?"],
    rep_type: ["What went wrong?", "के समस्या भयो?"],
    it1: ["Money deducted but not received", "पैसा काटियो तर पुगेन"],
    it2: ["Sent to the wrong person", "गलत व्यक्तिलाई गयो"],
    it3: ["Charged twice", "दुई पटक काटियो"],
    it4: ["I did not make this payment", "यो भुक्तानी मैले गरेको होइन"],
    it5: ["Fraud or scam call", "ठगी वा ठगीको फोन"],
    rep_desc: ["Tell us more (optional)", "थप बताउनुहोस् (ऐच्छिक)"],
    rep_ok: [
      "Complaint {0} registered. We will reply within 24 hours.",
      "उजुरी {0} दर्ता भयो। २४ घण्टाभित्र जवाफ दिनेछौं।",
    ],
    e_type: ["Choose what went wrong.", "समस्या छान्नुहोस्।"],
    lost_b: ["Act fast to keep your money safe:", "पैसा सुरक्षित राख्न छिटो गर्नुहोस्:"],
    lost1: ["Freeze your wallet now (button below).", "अहिले नै वालेट रोक्नुहोस् (तलको बटन)।"],
    lost2: ["Block your SIM with NTC or Ncell.", "NTC वा Ncell मा SIM ब्लक गर्नुहोस्।"],
    lost3: [
      "On your new phone, log in with OTP and set a new PIN.",
      "नयाँ फोनमा OTP बाट लगइन गरी नयाँ PIN बनाउनुहोस्।",
    ],
    rec1: [
      "Get a new SIM with the same number from your operator.",
      "आफ्नो कम्पनीबाट उही नम्बरको नयाँ SIM लिनुहोस्।",
    ],
    rec2: ["Log in with the OTP sent to that number.", "त्यो नम्बरमा आएको OTP बाट लगइन गर्नुहोस्।"],
    rec3: [
      "Changed your number? Chat with us with your citizenship ready.",
      "नम्बर बदलियो? नागरिकता तयार राखेर च्याट गर्नुहोस्।",
    ],
    startrec: ["Start recovery", "फिर्ता सुरु गर्नुहोस्"],
    // agents
    ag_t: ["Nearby agents", "नजिकका एजेन्ट"],
    ag_s: ["Load cash or withdraw at these shops", "यी पसलमा नगद लोड वा निकाल्न सकिन्छ"],
    open: ["Open {0}", "{0} खुल्छ"],
    notif_t: ["Notifications", "सूचनाहरू"],
    markread: ["Mark all as read", "सबै पढियो"],
    operator: ["Operator", "कम्पनी"],
    search_sv: ["Search services", "सेवा खोज्नुहोस्"],
    nomatch: ["Nothing matches your search.", "खोजसँग केही मिलेन।"],
    money_t: ["Money", "पैसा"],
    demo_t: ["Demo settings", "डेमो सेटिङ"],
    demo_s: [
      "For presentations: change the network to show how the app handles weak or no internet. Sample data only — no real money moves.",
      "प्रस्तुतिका लागि: कमजोर वा इन्टरनेट नहुँदा एपले कसरी काम गर्छ देखाउन नेटवर्क बदल्नुहोस्। नमुना डाटा मात्र — वास्तविक पैसा चल्दैन।",
    ],
    demo_net: ["Network", "नेटवर्क"],
    net_n: ["Normal", "सामान्य"],
    net_s: ["Slow", "ढिलो"],
    net_o: ["Offline", "अफलाइन"],
    demo_exp: ["Expire session now", "सत्र अहिले समाप्त गर्नुहोस्"],
    demo_reset: ["Reset demo data", "डेमो डाटा रिसेट"],
    demo_codes: ["Demo accounts", "डेमो खाता"],
    demo_otp_note: ["The SMS code is shown at the top of the code screen (no real SMS is sent).", "SMS कोड कोड हाल्ने स्क्रिनको माथि देखिन्छ (साँचो SMS पठाइँदैन)।"],
    demo_admin_note: ["Database view for the supervisor: open /admin on the same website.", "सुपरभाइजरका लागि डाटाबेस हेर्न: यही वेबसाइटमा /admin खोल्नुहोस्।"],
    bankl: ["Bank", "बैंक"],
    fav_s: ["Starred services appear on your home screen.", "तारा लगाएका सेवा गृहमा देखिन्छन्।"],
  };

  /* ---------- 3. HELPERS: text, Nepali digits, money (lakh format), dates ---------- */
  const t = (k, ...a) => {
    let s = (L[k] || [k, k])[S.lang === "ne" ? 1 : 0];
    a.forEach((x, i) => {
      s = s.split("{" + i + "}").join(x);
    });
    return s;
  };
  const nd = (s) => (S.lang === "ne" ? String(s).replace(/\d/g, (d) => ND[d]) : String(s));
  const esc = (s) =>
    String(s == null ? "" : s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  function grp(n) {
    const s = Math.floor(Math.abs(n)).toString();
    const l3 = s.slice(-3),
      r = s.slice(0, -3);
    return (r ? r.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," : "") + l3;
  }
  function money(n, dec) {
    const d =
      dec === false
        ? ""
        : "." +
          Math.round((Math.abs(n) % 1) * 100)
            .toString()
            .padStart(2, "0");
    return (S.lang === "ne" ? "रु. " : "Rs. ") + nd(grp(n) + d);
  }
  const MON_E = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MON_N = [
    "जनवरी",
    "फेब्रुअरी",
    "मार्च",
    "अप्रिल",
    "मे",
    "जुन",
    "जुलाई",
    "अगस्ट",
    "सेप्टेम्बर",
    "अक्टोबर",
    "नोभेम्बर",
    "डिसेम्बर",
  ];
  function ftime(d) {
    let h = d.getHours(),
      m = String(d.getMinutes()).padStart(2, "0"),
      h12 = h % 12 || 12;
    if (S.lang === "ne") {
      const p = h < 4 ? "राति" : h < 12 ? "बिहान" : h < 17 ? "दिउँसो" : h < 20 ? "बेलुका" : "राति";
      return p + " " + nd(h12 + ":" + m);
    }
    return h12 + ":" + m + " " + (h < 12 ? "AM" : "PM");
  }
  function sameDay(a, b) {
    return a.toDateString() === b.toDateString();
  }
  function fdate(d, full) {
    const n = new Date(),
      y = new Date(n - 864e5);
    if (!full) {
      if (sameDay(d, n)) return t("today");
      if (sameDay(d, y)) return t("yesterday");
    }
    return S.lang === "ne"
      ? MON_N[d.getMonth()] + " " + nd(d.getDate()) + (full ? ", " + nd(d.getFullYear()) : "")
      : MON_E[d.getMonth()] + " " + d.getDate() + (full ? ", " + d.getFullYear() : "");
  }
  const fdt = (d) => fdate(d, true) + " · " + ftime(d);
  const phone = (m) => nd(String(m).replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3"));
  const P = (o) => "data-p='" + JSON.stringify(o).replace(/'/g, "&#39;") + "'";
  const nm = (o) => (S.lang === "ne" && o && o.ne ? o.ne : o ? o.n : "");
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function ini(n) {
    return String(n || "?")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  }
  const AVC = ["", "g", "t", "w"];
  const avc = (n) => AVC[hash(n) % 4];
  function tid() {
    const d = new Date();
    return (
      "SJ" +
      String(d.getFullYear()).slice(2) +
      String(d.getMonth() + 1).padStart(2, "0") +
      String(d.getDate()).padStart(2, "0") +
      Math.random().toString(36).slice(2, 8).toUpperCase()
    );
  }

  /* ---------- 4. ICONS (inline SVG paths) ---------- */
  /* icons */
  const IP = {
    settings: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M16 4v4M10 10v4M18 16v4",
    home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
    grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    scan: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6",
    send: "M7 17 17 7M8 7h9v9",
    recv: "M17 7 7 17M16 17H7V8",
    plus: "M12 5v14M5 12h14",
    wadd: "M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 7l11-3v3M16 13.5h.01",
    bank: "M3 9 12 4l9 5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18",
    qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z",
    phone: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2",
    bolt: "M13 3 5 14h6l-1 7 8-11h-6z",
    drop: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
    wifi: "M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01",
    tv: "M3 6h18v11H3zM8 21h8M12 17v4",
    shield: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4",
    gov: "M12 3 3 8h18zM5 8v10M9.5 8v10M14.5 8v10M19 8v10M3 21h18",
    school: "M2 9 12 4l10 5-10 5zM6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5",
    bus: "M5 4h14a1 1 0 0 1 1 1v13H4V5a1 1 0 0 1 1-1zM4 11h16M7 18v2M17 18v2M8 14.5h.01M16 14.5h.01",
    store: "M4 9l1-5h14l1 5M4 9v11h16V9M4 9h16M9 20v-6h6v6",
    umb: "M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9zM12 12v7a2 2 0 0 0 4 0",
    bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
    eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    eyeoff:
      "M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.3 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2",
    gift: "M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S10 3 7.5 4 9 7 12 7zM12 7s2-4 4.5-3S15 7 12 7z",
    help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01",
    chev: "M9 6l6 6-6 6",
    back: "M15 6l-6 6 6 6",
    check: "M5 12.5l4.5 4.5L19 7",
    x: "M6 6l12 12M18 6 6 18",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1",
    share: "M12 3v12M7 8l5-5 5 5M5 14v6h14v-6",
    lock: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
    finger:
      "M12 11v4M8 9a4 4 0 0 1 8 0v3M5 12a7 7 0 0 1 14-2M9 17c1-1 1-3 1-5M15 13c0 3-1 5-2 7M6 16c.5-1 1-2 1-4",
    alert: "M12 3 2 20h20zM12 10v4M12 17h.01",
    globe:
      "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
    star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
    chat: "M4 5h16v11H9l-5 4z",
    logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
    offline:
      "M3 3l18 18M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 5.5-3.5M22 9a15 15 0 0 0-9-4M5 12.5a10 10 0 0 1 3-2M19 12.5a10 10 0 0 0-3.5-2.2M12 19.5h.01",
    refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
    image: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01",
    device: "M3 5h18v11H3zM8 20h8",
    flag: "M5 21V4h11l-1.5 4L16 12H5",
    card: "M3 6h18v12H3zM3 10h18M7 15h3",
    pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    del: "M9 6h11v12H9l-6-6zM12 9l5 6M17 9l-5 6",
    torch: "M8 3h8l-1 6H9zM9 9h6v12H9zM12 13v3",
    swap: "M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7",
    pct: "M5 19 19 5M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  };
  function ic(n, s) {
    s = s || 22;
    return (
      '<svg width="' +
      s +
      '" height="' +
      s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      (IP[n] || IP.info) +
      '"/></svg>'
    );
  }
  const LOGO =
    '<svg width="50" height="50" viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="12" width="36" height="26" rx="7" fill="#1646A3"/><path d="M6 19h36" stroke="#3478F6" stroke-width="4"/><circle cx="33" cy="27" r="4.5" fill="#13B8A6"/><path d="M14 9l16-4 2 7" fill="none" stroke="#13B8A6" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- 5. SAMPLE DATA: contacts, banks, merchants, bills, packages ---------- */
  /* data */
  const CONTACTS = [
    { n: "Ram Bahadur Thapa", ne: "राम बहादुर थापा", m: "9851023456", fav: 1 },
    { n: "Anisha Gurung", ne: "अनिशा गुरुङ", m: "9806543210", fav: 1 },
    { n: "Bikash Rai", ne: "बिकाश राई", m: "9860011223", fav: 1 },
    { n: "Hari Thapa", ne: "हरि थापा", m: "9741122334" },
    { n: "Gita Adhikari", ne: "गीता अधिकारी", m: "9812345678" },
    { n: "Sunita Magar", ne: "सुनिता मगर", m: "9845566778" },
    { n: "Prakash Shrestha", ne: "प्रकाश श्रेष्ठ", m: "9818899001" },
    { n: "Mina Tamang", ne: "मीना तामाङ", m: "9861234098" },
  ];
  CONTACTS.forEach((c) => {
    c.id = "SJW-" + c.m.slice(0, 4) + "-" + c.m.slice(-4);
  });
  const POOL = [
    { n: "Krishna Bhandari", ne: "कृष्ण भण्डारी" },
    { n: "Sabina KC", ne: "सबिना केसी" },
    { n: "Dipendra Yadav", ne: "दीपेन्द्र यादव" },
    { n: "Laxmi Chaudhary", ne: "लक्ष्मी चौधरी" },
    { n: "Suresh Bista", ne: "सुरेश बिष्ट" },
  ];
  const BANKS = [
    ["nbl", "Nepal Bank Limited", "नेपाल बैंक लिमिटेड"],
    ["rbb", "Rastriya Banijya Bank", "राष्ट्रिय वाणिज्य बैंक"],
    ["nabil", "Nabil Bank", "नबिल बैंक"],
    ["gibl", "Global IME Bank", "ग्लोबल आइएमई बैंक"],
    ["nic", "NIC Asia Bank", "एनआईसी एसिया बैंक"],
    ["hbl", "Himalayan Bank", "हिमालयन बैंक"],
    ["sbl", "Siddhartha Bank", "सिद्धार्थ बैंक"],
    ["sanima", "Sanima Bank", "सानिमा बैंक"],
    ["kumari", "Kumari Bank", "कुमारी बैंक"],
    ["prabhu", "Prabhu Bank", "प्रभु बैंक"],
  ].map((b) => ({ id: b[0], n: b[1], ne: b[2] }));
  const bank = (id) => BANKS.find((b) => b.id === id);
  const bini = (b) =>
    b.n
      .split(" ")
      .filter((w) => !/^(Bank|Limited)$/.test(w))
      .map((w) => w[0])
      .join("")
      .slice(0, 3);
  const MERCHANTS = [
    { n: "Annapurna Momo Center", ne: "अन्नपूर्ण मम सेन्टर", loc: "Jawalakhel, Lalitpur", mid: "SJM-44021" },
    { n: "Shrestha Kirana Pasal", ne: "श्रेष्ठ किराना पसल", loc: "Ward 4, Bhimdatta", mid: "SJM-18730" },
    {
      n: "Gaun Ghar Fresh Veg",
      ne: "गाउँ घर ताजा तरकारी",
      loc: "Haat bazaar, Birendranagar",
      mid: "SJM-90512",
    },
  ];
  const AGENTS = [
    {
      n: "Laxmi Kirana & Remit",
      ne: "लक्ष्मी किराना तथा रेमिट",
      d: "0.4",
      a: "Ward 5, main chowk",
      an: "वडा ५, मुख्य चोक",
      o: "7 AM – 8 PM",
      on: "बिहान ७ – बेलुका ८",
    },
    {
      n: "Sagarmatha Mobile Center",
      ne: "सगरमाथा मोबाइल सेन्टर",
      d: "0.9",
      a: "Near bus park",
      an: "बसपार्क नजिक",
      o: "8 AM – 7 PM",
      on: "बिहान ८ – बेलुका ७",
    },
    {
      n: "Ganesh Cooperative Counter",
      ne: "गणेश सहकारी काउन्टर",
      d: "1.6",
      a: "Ward 3, school road",
      an: "वडा ३, स्कुल रोड",
      o: "10 AM – 5 PM",
      on: "बिहान १० – बेलुका ५",
    },
    {
      n: "Hamro Pasal",
      ne: "हाम्रो पसल",
      d: "2.3",
      a: "Ward 7, temple chowk",
      an: "वडा ७, मन्दिर चोक",
      o: "6 AM – 9 PM",
      on: "बिहान ६ – राति ९",
    },
  ];
  const PROVS = ["Koshi", "Madhesh", "Bagmati", "Gandaki", "Lumbini", "Karnali", "Sudurpashchim"];
  const PROVN = ["कोशी", "मधेश", "बागमती", "गण्डकी", "लुम्बिनी", "कर्णाली", "सुदूरपश्चिम"];
  const SV = {
    recharge: ["phone", "sv_recharge", ["recharge"]],
    electricity: ["bolt", "sv_elec", ["bill", { cat: "electricity" }]],
    water: ["drop", "sv_water", ["bill", { cat: "water" }]],
    internet: ["wifi", "sv_internet", ["bill", { cat: "internet" }]],
    tv: ["tv", "sv_tv", ["bill", { cat: "tv" }]],
    insurance: ["umb", "sv_ins", ["bill", { cat: "insurance" }]],
    govt: ["gov", "sv_govt", ["bill", { cat: "govt" }]],
    school: ["school", "sv_school", ["bill", { cat: "education" }]],
    travel: ["bus", "sv_travel", ["bus"]],
    merchant: ["store", "sv_merchant", ["scan"]],
    rewards: ["gift", "sv_rewards", ["rewards"]],
    receive: ["recv", "sv_receive", ["receive"]],
    agents: ["pin", "sv_agents", ["agents"]],
    help: ["help", "sv_help", ["help"]],
    send: ["send", "qa_send", ["send"]],
    load: ["wadd", "qa_load", ["load"]],
    bankt: ["bank", "qa_bank", ["banks", { mode: "transfer" }]],
  };
  const BILL = {
    electricity: {
      k: "sv_elec",
      ic: "bolt",
      prov: [["nea", "Nepal Electricity Authority (NEA)", "नेपाल विद्युत प्राधिकरण"]],
      f: ["counter", "scno", "custid"],
      r: [400, 2600],
    },
    water: {
      k: "sv_water",
      ic: "drop",
      prov: [
        ["kukl", "KUKL (Kathmandu Valley)", "काठमाडौं उपत्यका खानेपानी लिमिटेड"],
        ["nwsc", "Nepal Water Supply Corporation", "नेपाल खानेपानी संस्थान"],
        ["wuc", "Local water users committee", "स्थानीय खानेपानी उपभोक्ता समिति"],
      ],
      f: ["branch", "custno"],
      r: [150, 900],
    },
    internet: {
      k: "sv_internet",
      ic: "wifi",
      prov: [
        ["wlink", "WorldLink", "वर्ल्डलिंक"],
        ["vianet", "Vianet", "भायानेट"],
        ["dhi", "DishHome Internet", "डिसहोम इन्टरनेट"],
        ["classic", "Classic Tech", "क्लासिक टेक"],
      ],
      f: ["username"],
      r: [1000, 2400],
      plans: [
        ["30 Mbps · 1 month", 1695],
        ["60 Mbps · 3 months", 4950],
        ["100 Mbps · 12 months", 16500],
      ],
    },
    tv: {
      k: "sv_tv",
      ic: "tv",
      prov: [
        ["dishhome", "DishHome", "डिसहोम"],
        ["nettv", "NetTV", "नेटटिभी"],
      ],
      f: ["casid"],
      r: [350, 1200],
      plans: [
        ["Basic · 1 month", 350],
        ["Family HD · 1 month", 650],
        ["Family HD · 6 months", 3600],
      ],
    },
    govt: {
      k: "sv_govt",
      ic: "gov",
      prov: [
        ["traffic", "Traffic fine", "ट्राफिक जरिवाना"],
        ["passport", "Passport fee", "राहदानी शुल्क"],
        ["landtax", "Land revenue (Malpot)", "मालपोत"],
        ["vehicle", "Vehicle tax", "सवारी कर"],
      ],
      f: ["ref"],
      r: [500, 5000],
    },
    education: {
      k: "sv_school",
      ic: "school",
      prov: [
        ["school", "School fees", "विद्यालय शुल्क"],
        ["college", "College fees", "कलेज शुल्क"],
        ["exam", "Examination fees", "परीक्षा शुल्क"],
      ],
      f: ["inst", "student"],
      r: [1200, 9500],
    },
    insurance: {
      k: "sv_ins",
      ic: "umb",
      prov: [
        ["life", "Life insurance premium", "जीवन बीमा प्रिमियम"],
        ["health", "Health insurance", "स्वास्थ्य बीमा"],
        ["vehicleins", "Vehicle insurance", "सवारी बीमा"],
      ],
      f: ["policy"],
      r: [1500, 12000],
    },
  };
  const FLD = {
    counter: {
      sel: [
        "Baneshwor",
        "Ratnapark",
        "Bhaktapur",
        "Lalitpur",
        "Pokhara",
        "Butwal",
        "Birgunj",
        "Biratnagar",
        "Surkhet",
        "Dhangadhi",
      ],
    },
    scno: { ph: "011.06.012", min: 5 },
    custid: { ph: "1234567", min: 4, num: 1 },
    branch: { sel: ["Mahankal Chaur", "Tripureshwor", "Baneshwor", "Kirtipur", "Bhaktapur", "Lalitpur"] },
    custno: { ph: "102938", min: 4, num: 1 },
    username: { ph: "sita_sharma", min: 3 },
    casid: { ph: "0123456789", min: 6, num: 1 },
    ref: { ph: "TF-2083-1148", min: 5 },
    inst: { ph: "Shree Janajyoti Secondary School", min: 3 },
    student: { ph: "2083-114", min: 3 },
    policy: { ph: "LI-5560-2201", min: 5 },
  };
  const PKG = {
    ntc: {
      data: [
        ["1.5 GB · 7", 149, 7],
        ["4 GB · 28", 499, 28],
        ["Night unlimited · 7", 99, 7],
      ],
      voice: [
        ["100 min · 7", 120, 7],
        ["300 min · 28", 350, 28],
      ],
    },
    ncell: {
      data: [
        ["2 GB · 7", 179, 7],
        ["5 GB · 28", 549, 28],
        ["Social pack 3 GB · 14", 249, 14],
      ],
      voice: [
        ["120 min · 7", 135, 7],
        ["400 min · 28", 420, 28],
      ],
    },
  };
  const ROUTES = [
    "Kathmandu",
    "Pokhara",
    "Chitwan",
    "Butwal",
    "Birgunj",
    "Surkhet",
    "Dhangadhi",
    "Biratnagar",
  ];
  const ROUTEN = ["काठमाडौं", "पोखरा", "चितवन", "बुटवल", "वीरगन्ज", "सुर्खेत", "धनगढी", "विराटनगर"];
  const OPS = [
    { n: "Himal Deluxe Travels", ne: "हिमाल डिलक्स ट्राभल्स", dep: "6:30 AM", p: 1150 },
    { n: "Sagarmatha Tourist Coach", ne: "सगरमाथा टुरिस्ट कोच", dep: "7:15 AM", p: 1450 },
    { n: "Bheri Night Express", ne: "भेरी नाइट एक्सप्रेस", dep: "5:45 PM", p: 1250 },
  ];
  const OFFERS = [
    ["o1", "o1s", "a", "bolt"],
    ["o2", "o2s", "b", "phone"],
    ["o3", "o3s", "c", "gift"],
    ["o4", "o4s", "a", "bus"],
  ];

  /* ---------- 6. APP STATE and seed data ---------- */
  let K = 0;
  const S = {};
  function seed() {
    const m = (mins, o) =>
      Object.assign(
        { id: tid(), t: new Date(Date.now() - mins * 60000), status: "success", fee: 0, method: "wallet" },
        o,
      );
    Object.assign(S, {
      lang: S.lang || savedLang() || "ne",
      stack: [{ s: "splash", key: ++K }],
      simple: false,
      hide: false,
      net: S.net || "normal",
      bal: 12450.75,
      points: 1240,
      frozen: false,
      pin: "1234",
      bio: true,
      f: {},
      err: {},
      sheet: null,
      toast: null,
      pb: "",
      tries: 3,
      pinLock: 0,
      dir: "f",
      offers: { o1: true },
      favs: ["recharge", "electricity", "internet", "water"],
      dismissSimple: false,
      kycDoc: null,
      chat: [],
      priv: { find: true, name: false, mkt: false },
      nset: { tx: true, offers: true, bill: true, sms: true },
      devices: [
        { n: "Samsung Galaxy A15", cur: 1, loc: "Lalitpur, Bagmati", t: new Date() },
        { n: "Redmi Note 12", loc: "Pokhara, Gandaki", t: new Date(Date.now() - 8 * 864e5) },
      ],
      user: {
        n: "Sita Sharma",
        ne: "सीता शर्मा",
        mobile: "9841234567",
        email: "sita.sharma@gmail.com",
        prov: "Bagmati",
        addr: "Lalitpur-14, Ekantakuna",
        kyc: "verified",
      },
      linked: [
        { b: "nic", acc: "4521" },
        { b: "gibl", acc: "0873" },
      ],
      rwh: [
        {
          d: "Cashback · NEA bill",
          dn: "क्यासब्याक · बिजुली बिल",
          p: 25,
          t: new Date(Date.now() - 50 * 36e5),
        },
        { d: "Points from payments", dn: "भुक्तानीबाट अंक", p: 86, t: new Date(Date.now() - 120 * 36e5) },
        { d: "Redeemed for Rs. 50", dn: "रु. ५० मा साटियो", p: -500, t: new Date(Date.now() - 20 * 864e5) },
      ],
      notifs: [
        {
          i: "recv",
          t1: "Rs. 2,500 received from Ram Bahadur Thapa",
          t1n: "राम बहादुर थापाबाट रु. २,५०० आयो",
          t: new Date(Date.now() - 95 * 6e4),
          u: 1,
        },
        {
          i: "bolt",
          t1: "NEA bill due in 6 days (Baneshwor counter)",
          t1n: "बिजुली बिल ६ दिनमा तिर्नुपर्छ (बानेश्वर काउन्टर)",
          t: new Date(Date.now() - 5 * 36e5),
          u: 1,
        },
        {
          i: "gift",
          t1: "You earned Rs. 25 cashback on your NEA bill",
          t1n: "बिजुली बिलमा रु. २५ क्यासब्याक पाउनुभयो",
          t: new Date(Date.now() - 50 * 36e5),
        },
        {
          i: "shield",
          t1: "New login from Redmi Note 12 in Pokhara",
          t1n: "पोखरामा Redmi Note 12 बाट नयाँ लगइन",
          t: new Date(Date.now() - 8 * 864e5),
        },
      ],
      txs: [
        m(7, {
          dir: "out",
          cat: "bill",
          ic: "tv",
          n: "DishHome recharge",
          ne: "डिसहोम रिचार्ज",
          sub: "CAS ID 0412 7783 19",
          amount: 650,
          status: "pending",
          party: "DishHome",
        }),
        m(95, {
          dir: "in",
          cat: "received",
          n: "Ram Bahadur Thapa",
          ne: "राम बहादुर थापा",
          sub: "9851023456",
          amount: 2500,
          remark: "For tuition fees",
          party: "Ram Bahadur Thapa",
        }),
        m(330, {
          dir: "out",
          cat: "payment",
          n: "Shrestha Kirana Pasal",
          ne: "श्रेष्ठ किराना पसल",
          sub: "SJM-18730 · QR",
          amount: 1240,
          party: "Shrestha Kirana Pasal",
        }),
        m(400, {
          dir: "in",
          cat: "received",
          n: "Bikash Rai",
          ne: "बिकाश राई",
          sub: "9860011223",
          amount: 1500,
          party: "Bikash Rai",
        }),
        m(1260, {
          dir: "out",
          cat: "bill",
          ic: "bolt",
          n: "NEA electricity",
          ne: "बिजुली बिल (NEA)",
          sub: "SC No 011.06.012",
          amount: 1236,
          party: "Nepal Electricity Authority",
        }),
        m(1560, {
          dir: "out",
          cat: "recharge",
          n: "Ncell top-up",
          ne: "Ncell टपअप",
          sub: "9802345671",
          amount: 200,
          party: "Ncell",
        }),
        m(1800, {
          dir: "out",
          cat: "payment",
          n: "Annapurna Momo Center",
          ne: "अन्नपूर्ण मम सेन्टर",
          sub: "SJM-44021 · QR",
          amount: 380,
          party: "Annapurna Momo Center",
        }),
        m(2880, {
          dir: "out",
          cat: "transfer",
          n: "Anisha Gurung",
          ne: "अनिशा गुरुङ",
          sub: "9806543210",
          amount: 1000,
          remark: "Bill sharing",
          party: "Anisha Gurung",
        }),
        m(3000, {
          dir: "in",
          cat: "cashback",
          n: "Cashback · NEA offer",
          ne: "क्यासब्याक · बिजुली अफर",
          sub: "Sajilo Rewards",
          amount: 25,
          party: "Sajilo Rewards",
        }),
        m(4320, {
          dir: "out",
          cat: "bank",
          n: "Hari Thapa · Global IME Bank",
          ne: "हरि थापा · ग्लोबल आइएमई बैंक",
          sub: "A/C ••••6610",
          amount: 5000,
          fee: 10,
          party: "Hari Thapa",
        }),
        m(5760, {
          dir: "out",
          cat: "bill",
          ic: "wifi",
          n: "WorldLink internet",
          ne: "वर्ल्डलिंक इन्टरनेट",
          sub: "30 Mbps · 1 month",
          amount: 1695,
          party: "WorldLink",
        }),
        m(7200, {
          dir: "in",
          cat: "load",
          n: "Loaded from Global IME Bank",
          ne: "ग्लोबल आइएमई बैंकबाट लोड",
          sub: "A/C ••••0873",
          amount: 10000,
          party: "Global IME Bank",
        }),
        m(9000, {
          dir: "out",
          cat: "transfer",
          n: "Hari Thapa",
          ne: "हरि थापा",
          sub: "9741122334",
          amount: 750,
          status: "failed",
          reason: "Receiver's monthly wallet limit was reached.",
          reasonNe: "प्राप्तकर्ताको मासिक वालेट सीमा पुगेको थियो।",
          party: "Hari Thapa",
        }),
        m(12000, {
          dir: "out",
          cat: "bill",
          ic: "drop",
          n: "KUKL water",
          ne: "खानेपानी (KUKL)",
          sub: "Customer 102938",
          amount: 412,
          party: "KUKL",
        }),
        m(15600, {
          dir: "out",
          cat: "recharge",
          n: "NTC data · 4 GB",
          ne: "NTC डाटा · ४ GB",
          sub: "9841234567",
          amount: 499,
          party: "Nepal Telecom",
        }),
      ],
    });
  }
  seed();

  // the chosen language is remembered on this phone (light convenience only)
  function savedLang() {
    try {
      return localStorage.getItem("sajilo_lang");
    } catch (e) {
      return null;
    }
  }

  /* ---------- 6b. BACKEND API: talks to the Flask + SQLite server (app.py) ---------- */
  async function api(path, data) {
    const opt = { method: data ? "POST" : "GET", headers: { "Content-Type": "application/json" }, credentials: "same-origin" };
    if (data) opt.body = JSON.stringify(data);
    try {
      const r = await fetch(path, opt);
      return await r.json();
    } catch (e) {
      return { ok: false, error: "network" };
    }
  }
  // copy the user, balance, points, transactions and logins sent by the server into the app state
  function applyState(d) {
    if (!d) return;
    if (d.user) {
      Object.assign(S.user, d.user);
      S.user.ref = (S.user.n.split(" ")[0].toUpperCase() + "250").slice(0, 8);
    }
    if (d.bal !== undefined) S.bal = d.bal;
    if (d.points !== undefined) S.points = d.points;
    if (d.txs) S.txs = d.txs.map((x) => Object.assign(x, { t: new Date(x.t) }));
    if (d.logins) S.logins = d.logins.map((l) => Object.assign(l, { t: new Date(l.t) }));
  }
  function srvMsg(e) {
    const k = "srv_" + e;
    return L[k] ? t(k) : t("srv_failed");
  }
  // a wrong or locked PIN reported by the server (3 tries, then 30 seconds)
  function srvPinFail(d) {
    S.pb = "";
    if (d.error === "locked") {
      S.pinLock = Date.now() + 30000;
      S.pinErr = t("pin_locked");
      setTimeout(() => {
        S.pinErr = "";
        render();
      }, 30000);
    } else if (d.error === "wrong_pin") {
      S.tries = d.tries_left;
      S.pinErr = t("pin_wrong", nd(d.tries_left));
    } else S.pinErr = srvMsg(d.error);
    render();
  }

  /* ---------- 7. NAVIGATION: go(), back(), tab() ---------- */
  /* navigation */
  const top = () => S.stack[S.stack.length - 1];
  function go(s, p) {
    S.stack.push({ s: s, p: p || {}, key: ++K });
    S.dir = "f";
    S.err = {};
    render();
  }
  function back() {
    if (S.stack.length > 1) {
      S.stack.pop();
      S.dir = "b";
      S.err = {};
      render();
    } else tab("home");
  }
  function tab(s) {
    S.stack = [{ s: s, p: {}, key: ++K }];
    S.dir = "f";
    S.err = {};
    render();
  }
  function replace(s, p) {
    S.stack[S.stack.length - 1] = { s: s, p: p || {}, key: ++K };
    S.dir = "f";
    render();
  }
  let toastT;
  function toast(msg, tone) {
    S.toast = { msg: msg, tone: tone || "ok" };
    clearTimeout(toastT);
    toastT = setTimeout(() => {
      S.toast = null;
      render();
    }, 3000);
    render();
  }
  function copy(text, msg) {
    try {
      navigator.clipboard.writeText(text).then(
        () => toast(msg || t("copied")),
        () => toast(msg || t("copied")),
      );
    } catch (e) {
      toast(msg || t("copied"));
    }
  }

  /* ---------- 8. REUSABLE UI COMPONENTS ---------- */
  /* components */
  function hdr(title, o) {
    o = o || {};
    return (
      '<header class="hd">' +
      (o.noback ? "" : '<button class="ib" data-a="back" aria-label="Back">' + ic("back") + "</button>") +
      "<h1>" +
      title +
      "</h1>" +
      (o.right || "") +
      "</header>"
    );
  }
  function steps(n, tot, k) {
    return (
      '<div class="steps"><div class="small mut b">' +
      t("step", nd(n), nd(tot)) +
      " · " +
      t(k) +
      '</div><div class="bar"><i style="width:' +
      (n / tot) * 100 +
      '%"></i></div></div>'
    );
  }
  const guide = (k) =>
    S.simple
      ? '<div class="note guide" style="margin-bottom:14px">' +
        ic("info", 20) +
        "<span>" +
        t(k) +
        "</span></div>"
      : "";
  const note = (kind, txt, icon) =>
    '<div class="note ' +
    kind +
    '">' +
    ic(icon || (kind === "err" ? "alert" : kind === "ok" ? "check" : "info"), 20) +
    "<span>" +
    txt +
    "</span></div>";
  const tgl = (on, a, v, lab, dis) =>
    '<button class="tg" role="switch" aria-checked="' +
    !!on +
    '" aria-label="' +
    esc(lab) +
    '" data-a="' +
    a +
    '" data-v="' +
    (v || "") +
    '"' +
    (dis ? " disabled" : "") +
    "></button>";
  const av = (n, cls) => '<span class="av ' + (cls == null ? avc(n) : cls) + '">' + esc(ini(n)) + "</span>";
  const errt = (k) =>
    S.err[k]
      ? '<div class="errt" role="alert">' + ic("alert", 16) + "<span>" + S.err[k] + "</span></div>"
      : "";
  function fld(id, lab, o) {
    o = o || {};
    const v = S.f[id] != null ? S.f[id] : "";
    let inner;
    if (o.sel) {
      inner =
        '<select class="inp' +
        (S.err[id] ? " bad" : "") +
        '" id="' +
        id +
        '" data-f="' +
        id +
        '">' +
        o.sel
          .map(
            (x, i) =>
              '<option value="' +
              esc(x) +
              '"' +
              (v === x ? " selected" : "") +
              ">" +
              esc(o.seln ? o.seln[i] : x) +
              "</option>",
          )
          .join("") +
        "</select>";
    } else
      inner =
        '<input class="inp' +
        (S.err[id] ? " bad" : "") +
        '" id="' +
        id +
        '" data-f="' +
        id +
        '" value="' +
        esc(v) +
        '"' +
        (o.ph ? ' placeholder="' + esc(o.ph) + '"' : "") +
        (o.num ? ' inputmode="numeric"' : "") +
        (o.max ? ' maxlength="' + o.max + '"' : "") +
        (o.live ? ' data-live="1"' : "") +
        ' autocomplete="off">';
    return (
      '<div class="fld"><label for="' +
      id +
      '">' +
      lab +
      "</label>" +
      (o.pre ? '<div class="pre"><span>' + o.pre + "</span>" + inner + "</div>" : inner) +
      errt(id) +
      "</div>"
    );
  }
  function pill(st) {
    return st === "success"
      ? ""
      : '<span class="pill ' +
          (st === "pending" ? "pd" : "fl") +
          '">' +
          t(st === "pending" ? "st_pd" : "st_fl") +
          "</span>";
  }
  const CATI = {
    transfer: "send",
    received: "recv",
    payment: "store",
    recharge: "phone",
    bank: "bank",
    load: "wadd",
    bill: "bolt",
    cashback: "gift",
    travel: "bus",
  };
  function txRow(x) {
    const cl = x.dir === "in" ? "g" : x.status === "failed" ? "e" : "";
    return (
      '<button class="it" data-a="go" data-v="receipt" ' +
      P({ id: x.id }) +
      '><span class="av sq ' +
      cl +
      '">' +
      ic(x.ic || CATI[x.cat], 20) +
      '</span><span class="tx"><span class="t1" style="display:block">' +
      esc(nm(x)) +
      '</span><span class="t2" style="display:block">' +
      fdate(x.t) +
      " · " +
      ftime(x.t) +
      '</span></span><span class="r"><span class="num b ' +
      (x.dir === "in" && x.status === "success" ? "pos" : "") +
      '" style="display:block;' +
      (x.status === "failed" ? "text-decoration:line-through;color:var(--mut)" : "") +
      '">' +
      (x.dir === "in" ? "+ " : "− ") +
      money(x.amount) +
      "</span>" +
      pill(x.status) +
      "</span></button>"
    );
  }
  function nav(on) {
    const it = [
      ["home", "home", "nav_home"],
      ["services", "grid", "nav_services"],
      ["scan", "scan", "nav_scan"],
      ["history", "clock", "nav_history"],
      ["profile", "user", "nav_profile"],
    ];
    return (
      '<nav class="nav" aria-label="Main">' +
      it
        .map((i) =>
          i[0] === "scan"
            ? '<button data-a="tab" data-v="scan" aria-label="' +
              t("nav_scan") +
              '"><span class="scan">' +
              ic("scan", 26) +
              "</span><span>" +
              t("nav_scan") +
              "</span></button>"
            : '<button data-a="tab" data-v="' +
              i[0] +
              '" class="' +
              (on === i[0] ? "on" : "") +
              '"' +
              (on === i[0] ? ' aria-current="page"' : "") +
              ">" +
              ic(i[1], 24) +
              "<span>" +
              t(i[2]) +
              "</span></button>",
        )
        .join("") +
      "</nav>"
    );
  }
  function svBtn(k) {
    const s = SV[k];
    return (
      '<button data-a="sv" data-v="' +
      k +
      '"><span class="ic-c' +
      (["rewards", "agents", "help"].includes(k) ? " t" : "") +
      '">' +
      ic(s[0], 24) +
      "</span><span>" +
      t(s[1]) +
      "</span></button>"
    );
  }
  function kp(withBio) {
    const ks = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
    const dis = Date.now() < S.pinLock ? " disabled" : "";
    return (
      '<div class="kp">' +
      ks.map((k) => '<button data-a="key" data-v="' + k + '"' + dis + ">" + nd(k) + "</button>").join("") +
      (withBio && S.bio
        ? '<button data-a="bio" aria-label="' + t("bio") + '"' + dis + ">" + ic("finger", 28) + "</button>"
        : "<span></span>") +
      '<button data-a="key" data-v="0"' +
      dis +
      ">" +
      nd(0) +
      '</button><button data-a="key" data-v="del" aria-label="Delete"' +
      dis +
      ">" +
      ic("del", 26) +
      "</button></div>"
    );
  }
  function pins() {
    return (
      '<div class="pins' +
      (S.pinErr ? " bad" : "") +
      '" aria-label="PIN, ' +
      S.pb.length +
      ' of 4 entered">' +
      [0, 1, 2, 3].map((i) => '<i class="' + (i < S.pb.length ? "f" : "") + '"></i>').join("") +
      "</div>" +
      (S.pinErr
        ? '<div class="errt" style="justify-content:center" role="alert">' + S.pinErr + "</div>"
        : "") +
      (S.bioBusy
        ? '<div class="small mut" style="text-align:center;animation:pulse 1s infinite">' +
          t("bio_wait") +
          "</div>"
        : "")
    );
  }
  function amtpad() {
    const ks = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "del"];
    return (
      '<div class="kp">' +
      ks
        .map(
          (k) =>
            '<button data-a="ak" data-v="' +
            k +
            '"' +
            (k === "del" ? ' aria-label="Delete"' : "") +
            ">" +
            (k === "del" ? ic("del", 26) : nd(k)) +
            "</button>",
        )
        .join("") +
      "</div>"
    );
  }
  const amtv = () => Number(S.f.amt || 0);
  function qr(seed, amt) {
    const N = 27,
      r = mul(hash(seed + (amt || "")));
    let c = "";
    const fin = (x, y) => (x < 7 && y < 7) || (x > N - 8 && y < 7) || (x < 7 && y > N - 8);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        if (fin(x, y)) continue;
        if (r() > 0.52) c += "M" + x + " " + y + "h1v1h-1z";
      }
    const f = (x, y) =>
      '<rect x="' +
      (x + 0.5) +
      '" y="' +
      (y + 0.5) +
      '" width="6" height="6" rx="1.4" fill="none" stroke="#17243A" stroke-width="1"/><rect x="' +
      (x + 2) +
      '" y="' +
      (y + 2) +
      '" width="3" height="3" rx=".6" fill="#17243A"/>';
    return (
      '<svg class="q" viewBox="-1 -1 ' +
      (N + 2) +
      " " +
      (N + 2) +
      '" role="img" aria-label="QR code"><path d="' +
      c +
      '" fill="#17243A"/>' +
      f(0, 0) +
      f(N - 7, 0) +
      f(0, N - 7) +
      '<rect x="10.5" y="10.5" width="6" height="6" rx="1.5" fill="#fff"/><circle cx="13.5" cy="13.5" r="2.2" fill="#13B8A6"/></svg>'
    );
  }
  function mul(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t2 = Math.imul(a ^ (a >>> 15), 1 | a);
      t2 = (t2 + Math.imul(t2 ^ (t2 >>> 7), 61 | t2)) ^ t2;
      return ((t2 ^ (t2 >>> 14)) >>> 0) / 4294967296;
    };
  }
  const isMob = (m) => /^9[78]\d{8}$/.test(m);
  function operator(m) {
    if (!m || m.length < 3) return null;
    const p = m.slice(0, 3);
    if (["984", "985", "986", "974", "975", "976"].includes(p)) return "ntc";
    if (["980", "981", "982", "970"].includes(p)) return "ncell";
    if (m.length >= 3) return "other";
  }
  const OPN = { ntc: "Nepal Telecom (NTC)", ncell: "Ncell" };
  const firstName = () => nm(S.user).split(" ")[0] || "";

  /* ---------- 9. SCREENS: auth, home, notifications, services ---------- */
  /* screens */
  const SCR = {};
  SCR.splash = () =>
    '<div class="splash"><div class="logo">' +
    LOGO +
    '</div><div class="nm">Sajilo Wallet</div><div class="ne">सजिलो वालेट</div><div class="tg2">' +
    t("tagline") +
    '</div><div class="ldbar"><i></i></div></div>';
  SCR.welcome = () =>
    '<main class="body" style="padding-top:40px;display:flex;flex-direction:column"><div class="logo" style="box-shadow:0 0 0 1px var(--line)">' +
    LOGO +
    '</div><h1 style="font-size:28px;line-height:1.2;margin:22px 0 8px">' +
    t("welcome_t") +
    '</h1><p class="mut" style="margin:0 0 26px">' +
    t("welcome_s") +
    '</p><div class="lab" style="margin-bottom:8px">' +
    t("choose_lang") +
    '</div><div class="row2" style="margin-bottom:auto"><button class="btn ' +
    (S.lang === "ne" ? "" : "sec") +
    '" data-a="lang" data-v="ne">नेपाली</button><button class="btn ' +
    (S.lang === "en" ? "" : "sec") +
    '" data-a="lang" data-v="en">English</button></div><div style="display:grid;gap:10px;margin-top:30px"><button class="btn" data-a="start" data-v="reg">' +
    t("create") +
    '</button><button class="btn ghost" data-a="start" data-v="login">' +
    t("havelogin") +
    '</button></div><p class="small mut" style="text-align:center;margin:14px 0 0">' +
    t("tagline") +
    "</p></main>";
  SCR.login = () =>
    hdr("") +
    '<main class="body"><h2 style="font-size:24px;margin:4px 0 6px">' +
    t(S.f.reg ? "reg_t" : "login_t") +
    '</h2><p class="mut" style="margin:0 0 20px">' +
    t("login_s") +
    "</p>" +
    fld("mobile", t("mobile"), { pre: "+977", num: 1, max: 10, ph: "98XXXXXXXX" }) +
    (S.f.reg
      ? '<label class="chk"><input type="checkbox" id="agree" data-chk="agree"' +
        (S.f.agree ? " checked" : "") +
        "><span>" +
        t("agree") +
        ' · <button class="lnk" style="min-height:0;padding:0" data-a="sheet" data-v="terms">' +
        t("readterms") +
        "</button></span></label>" +
        errt("agree")
      : "") +
    '</main><div class="foot"><button class="btn" data-a="loginGo">' +
    t("cont") +
    "</button></div>";
  SCR.otp = () =>
    hdr("") +
    '<main class="body"><div class="card" style="display:flex;gap:12px;align-items:flex-start;margin:4px 0 20px;background:#17243A;color:#fff;box-shadow:none"><span class="av" style="background:#2B3B57;color:#fff">' +
    ic("chat", 20) +
    '</span><span><span class="small" style="opacity:.75;display:block">' +
    t("sms_from") +
    '</span><span style="font-size:14.5px">' +
    t("sms_body", nd(S.f.demoCode || "------")) +
    '</span></span></div><h2 style="font-size:24px;margin:0 0 6px">' +
    t("otp_t") +
    '</h2><p class="mut" style="margin:0 0 18px">' +
    t("otp_s", phone(S.f.mobile || "")) +
    '</p><input class="inp' +
    (S.err.otp ? " bad" : "") +
    '" id="otp" data-f="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" aria-label="' +
    t("otp_t") +
    '" value="' +
    esc(S.f.otp || "") +
    '" style="font-size:28px;letter-spacing:14px;text-align:center;height:64px;font-weight:600">' +
    errt("otp") +
    '<button class="lnk" data-a="resend" style="margin-top:8px">' +
    t("resend") +
    '</button></main><div class="foot"><button class="btn" data-a="otpGo">' +
    t("verify") +
    "</button></div>";
  SCR.setpin = () => {
    const st = S.f.pinStage || "set1";
    return (
      hdr(S.f.resetting ? t("chpin") : "") +
      '<main class="body" style="text-align:center"><div style="width:64px;height:64px;border-radius:20px;background:var(--tint);color:var(--p);display:grid;place-items:center;margin:10px auto 14px">' +
      ic("lock", 30) +
      '</div><h2 style="font-size:22px;margin:0 0 6px">' +
      t(st === "set1" ? "setpin_t" : "setpin2_t") +
      '</h2><p class="mut small" style="margin:0 8px">' +
      t("setpin_s") +
      "</p>" +
      pins() +
      '</main><div class="kpw">' +
      kp(false) +
      "</div>"
    );
  };
  SCR.profileSetup = () =>
    hdr(t("prof_t"), { noback: 1 }) +
    '<main class="body">' +
    fld("name", t("fullname"), { ph: "Sita Sharma" }) +
    fld("email", t("email"), { ph: "name@gmail.com" }) +
    fld("prov", t("province"), { sel: PROVS, seln: S.lang === "ne" ? PROVN : PROVS }) +
    '<div class="card" style="display:flex;align-items:center;gap:12px;margin-bottom:12px">' +
    ic("finger", 24) +
    '<span style="flex:1" class="b">' +
    t("usebio") +
    "</span>" +
    tgl(S.bio, "tbio", "", t("usebio")) +
    "</div>" +
    note("info", t("terms_b").split("\n")[0].replace("• ", "")) +
    '</main><div class="foot"><button class="btn" data-a="profGo">' +
    t("finish") +
    "</button></div>";
  SCR.lock = (p) =>
    '<main class="body" style="text-align:center;padding-top:36px"><div class="logo" style="margin:0 auto;box-shadow:0 0 0 1px var(--line);width:64px;height:64px">' +
    LOGO +
    '</div><h2 style="font-size:22px;margin:16px 0 4px">' +
    t("lock_t", esc(firstName())) +
    '</h2><p class="mut" style="margin:0">' +
    t("lock_s") +
    "</p>" +
    (p.expired
      ? '<div style="margin-top:14px;text-align:left">' + note("warn", t("expired"), "clock") + "</div>"
      : "") +
    pins() +
    '<button class="lnk" data-a="forgot">' +
    t("forgot") +
    '</button></main><div class="kpw">' +
    kp(true) +
    "</div>";

  function balCard() {
    const h = S.hide;
    return (
      '<section class="bal" aria-label="' +
      t("avail") +
      '"><div class="lbl">' +
      t("avail") +
      '<button class="eye" data-a="hide" aria-label="' +
      (h ? "Show balance" : "Hide balance") +
      '">' +
      ic(h ? "eye" : "eyeoff", 18) +
      '</button></div><div class="amt num">' +
      (h ? "•••••••" : money(S.bal)) +
      '</div><div class="wid">' +
      t("wid") +
      ": " +
      S.user.wid +
      '</div><div style="height:44px"></div><button class="add" data-a="go" data-v="load">' +
      ic("plus", 18) +
      t("addmoney") +
      "</button></section>"
    );
  }
  function homeHd() {
    const unread = S.notifs.some((n) => n.u);
    return (
      '<header class="hd" style="padding-left:16px"><button class="av" style="border:0;cursor:pointer;width:44px;height:44px" data-a="tab" data-v="profile" aria-label="' +
      t("nav_profile") +
      '">' +
      esc(ini(nm(S.user))) +
      '</button><div style="flex:1;margin-left:6px"><div class="small mut">' +
      t("brand") +
      '</div><div class="b" style="font-size:17px">' +
      t("greet", esc(firstName())) +
      '</div></div><button class="ib" data-a="lang" data-v="' +
      (S.lang === "ne" ? "en" : "ne") +
      '" aria-label="Language" style="width:auto;padding:0 10px;font-weight:700;font-size:14px;gap:4px;display:flex">' +
      ic("globe", 18) +
      (S.lang === "ne" ? "EN" : "ने") +
      '</button><button class="ib" data-a="go" data-v="notifs" aria-label="' +
      t("notifs") +
      '">' +
      ic("bell") +
      (unread ? '<span class="dot"></span>' : "") +
      "</button></header>"
    );
  }
  SCR.home = () => {
    if (S.simple)
      return (
        homeHd() +
        '<main class="body">' +
        balCard() +
        '<div class="big-t" style="margin-top:16px">' +
        [
          ["send", "send", "qa_send", "simple_send2"],
          ["load", "wadd", "qa_load", "simple_load2"],
          ["merchant", "scan", "qa_scan", "simple_scan2"],
          ["recharge", "phone", "sv_recharge", "simple_rec2"],
          ["electricity", "bolt", "sv_elec", "simple_elec2"],
          ["hist", "clock", "nav_history", "simple_hist2"],
        ]
          .map(
            (b) =>
              '<button data-a="' +
              (b[0] === "hist" ? "tab" : "sv") +
              '" data-v="' +
              (b[0] === "hist" ? "history" : b[0]) +
              '"><span class="ic-c">' +
              ic(b[1], 26) +
              '</span><span class="l1">' +
              t(b[2]) +
              '</span><span class="l2">' +
              t(b[3]) +
              "</span></button>",
          )
          .join("") +
        '</div><button class="btn sec" style="margin-top:14px;min-height:60px" data-a="go" data-v="chat">' +
        ic("chat") +
        t("needhelp") +
        '</button><button class="btn ghost" style="margin-top:6px" data-a="simple">' +
        t("simple_off") +
        "</button></main>" +
        nav("home")
      );
    const rec = S.txs.slice(0, 4);
    const newU = !S.txs.length;
    return (
      homeHd() +
      '<main class="body">' +
      balCard() +
      '<div class="qa">' +
      [
        ["send", "send", "qa_send"],
        ["load", "wadd", "qa_load"],
        ["merchant", "scan", "qa_scan"],
        ["bankt", "bank", "qa_bank"],
      ]
        .map(
          (q) =>
            '<button data-a="sv" data-v="' +
            q[0] +
            '"><span class="ic-c">' +
            ic(q[1], 26) +
            "</span><span>" +
            t(q[2]) +
            "</span></button>",
        )
        .join("") +
      "</div>" +
      (newU ? '<div style="margin-top:16px">' + note("guide", t("welcome_new"), "info") + "</div>" : "") +
      (S.dismissSimple
        ? ""
        : '<div class="card" style="display:flex;gap:12px;align-items:center;margin-top:16px;padding:12px 14px"><span class="av t sq">' +
          ic("star", 20) +
          '</span><span style="flex:1"><span class="b" style="display:block;font-size:15px">' +
          t("simple_try") +
          '</span><span class="small mut">' +
          t("simple_try2") +
          "</span></span>" +
          tgl(false, "simple", "", t("simple_try")) +
          '<button class="ib" style="width:36px;height:36px" data-a="noSimple" aria-label="Dismiss">' +
          ic("x", 18) +
          "</button></div>") +
      (S.favs.length
        ? '<div class="sec-t">' +
          t("freq") +
          '<button class="lnk" data-a="go" data-v="favs">' +
          ic("star", 16) +
          '</button></div><div class="sv">' +
          S.favs.slice(0, 4).map(svBtn).join("") +
          "</div>"
        : "") +
      '<div class="sec-t">' +
      t("essential") +
      '<button class="lnk" data-a="tab" data-v="services">' +
      t("seeall") +
      '</button></div><div class="sv">' +
      [
        "recharge",
        "electricity",
        "water",
        "internet",
        "tv",
        "insurance",
        "govt",
        "school",
        "travel",
        "merchant",
        "rewards",
      ]
        .map(svBtn)
        .join("") +
      '<button data-a="tab" data-v="services"><span class="ic-c">' +
      ic("grid", 24) +
      "</span><span>" +
      t("sv_more") +
      "</span></button></div>" +
      '<div class="sec-t">' +
      t("offers") +
      '<button class="lnk" data-a="go" data-v="rewards">' +
      t("seeall") +
      '</button></div><div class="chips scrollx">' +
      OFFERS.slice(0, 3)
        .map(
          (o) =>
            '<button class="offer ' +
            o[2] +
            '" data-a="go" data-v="rewards"><span class="o1">' +
            t(o[0]) +
            '</span><span class="o2">' +
            t(o[1]) +
            "</span></button>",
        )
        .join("") +
      "</div>" +
      '<div class="sec-t">' +
      t("recent") +
      (rec.length ? '<button class="lnk" data-a="tab" data-v="history">' + t("seeall") + "</button>" : "") +
      "</div>" +
      (rec.length
        ? '<div class="list">' + rec.map(txRow).join("") + "</div>"
        : '<div class="list"><div class="empty">' + t("notx_new") + "</div></div>") +
      '<div class="card" style="margin-top:16px;display:flex;gap:12px"><span class="av t sq">' +
      ic("shield", 20) +
      '</span><span><span class="b" style="display:block">' +
      t("tip_t") +
      '</span><span class="small mut">' +
      t("tip") +
      "</span></span></div></main>" +
      nav("home")
    );
  };
  SCR.notifs = () =>
    hdr(t("notif_t"), {
      right: '<button class="lnk" data-a="readAll" style="padding-right:8px">' + t("markread") + "</button>",
    }) +
    '<main class="body"><div class="list">' +
    S.notifs
      .map(
        (n) =>
          '<div class="it"><span class="av sq' +
          (n.u ? "" : " t") +
          '">' +
          ic(n.i, 20) +
          '</span><span class="tx"><span style="display:block;font-size:14.5px;' +
          (n.u ? "font-weight:600" : "") +
          '">' +
          esc(S.lang === "ne" ? n.t1n : n.t1) +
          '</span><span class="t2" style="display:block">' +
          fdate(n.t) +
          " · " +
          ftime(n.t) +
          "</span></span>" +
          (n.u ? '<span class="dot" style="position:static;border:0"></span>' : "") +
          "</div>",
      )
      .join("") +
    "</div></main>";
  SCR.services = () => {
    const q = (S.f.svq || "").toLowerCase();
    const groups = [
      ["qa_send", ["send", "receive", "load", "bankt", "merchant"]],
      ["essential", ["recharge", "electricity", "water", "internet", "tv"]],
      ["f_pay", ["govt", "school", "insurance", "travel"]],
      ["sv_more", ["rewards", "agents", "help"]],
    ];
    const match = (k) => !q || L[SV[k][1]].join(" ").toLowerCase().includes(q);
    let body = groups
      .map((g) => {
        const ks = g[1].filter(match);
        return ks.length
          ? '<div class="sec-t">' +
              t(g[0] === "qa_send" ? "money_t" : g[0]) +
              '</div><div class="sv">' +
              ks.map(svBtn).join("") +
              "</div>"
          : "";
      })
      .join("");
    if (!body) body = '<div class="empty">' + t("nomatch") + "</div>";
    return (
      hdr(t("services"), { noback: 1 }) +
      '<main class="body"><div class="search">' +
      ic("search", 20) +
      '<input class="inp" id="svq" data-f="svq" data-live="1" placeholder="' +
      t("search_sv") +
      '" value="' +
      esc(S.f.svq || "") +
      '" aria-label="Search services"></div>' +
      body +
      "</main>" +
      nav("services")
    );
  };
  SCR.favs = () =>
    hdr(t("favsv")) +
    '<main class="body"><p class="mut small" style="margin-top:0">' +
    t("fav_s") +
    '</p><div class="list">' +
    [
      "recharge",
      "electricity",
      "water",
      "internet",
      "tv",
      "insurance",
      "govt",
      "school",
      "travel",
      "merchant",
    ]
      .map(
        (k) =>
          '<button class="it" data-a="fav" data-v="' +
          k +
          '" aria-pressed="' +
          S.favs.includes(k) +
          '"><span class="av sq">' +
          ic(SV[k][0], 20) +
          '</span><span class="tx t1">' +
          t(SV[k][1]) +
          '</span><span style="color:' +
          (S.favs.includes(k) ? "var(--warn)" : "#B7C2D4") +
          '"><svg width="24" height="24" viewBox="0 0 24 24" fill="' +
          (S.favs.includes(k) ? "currentColor" : "none") +
          '" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="' +
          IP.star +
          '"/></svg></span></button>',
      )
      .join("") +
    "</div></main>";

  /* ---------- 10. SEND MONEY (4 steps) ---------- */
  /* send */
  function lookup(q) {
    q = q.replace(/\s|-/g, "");
    if (isMob(q)) {
      const c = CONTACTS.find((c) => c.m === q);
      if (c) return c;
      if (q === S.user.mobile) return null;
      if (hash(q) % 5 === 4) return false;
      const p = POOL[hash(q) % POOL.length];
      return { n: p.n, ne: p.ne, m: q, id: "SJW-" + q.slice(0, 4) + "-" + q.slice(-4), unknown: 1 };
    }
    return undefined;
  }
  SCR.send = () => {
    const q = (S.f.rq || "").trim();
    const ql = q.toLowerCase();
    const list = CONTACTS.filter(
      (c) =>
        !q ||
        c.n.toLowerCase().includes(ql) ||
        c.ne.includes(q) ||
        c.m.includes(q.replace(/\D/g, "") || "#") ||
        c.id.toLowerCase() === ql,
    );
    const lk = q.length >= 10 ? lookup(q) : undefined;
    const recentNames = [
      ...new Set(S.txs.filter((x) => x.cat === "transfer" || x.cat === "received").map((x) => x.party)),
    ];
    const recents = recentNames
      .map((n) => CONTACTS.find((c) => c.n === n))
      .filter(Boolean)
      .slice(0, 3);
    const crow = (c) =>
      '<button class="it" data-a="pickTo" data-v="' +
      c.m +
      '">' +
      av(c.n) +
      '<span class="tx"><span class="t1" style="display:block">' +
      esc(nm(c)) +
      '</span><span class="t2" style="display:block">' +
      phone(c.m) +
      "</span></span>" +
      ic("chev", 20) +
      "</button>";
    let res = "";
    if (lk && !CONTACTS.includes(lk))
      res =
        '<div class="list" style="margin-bottom:12px"><button class="it" data-a="pickTo" data-v="' +
        lk.m +
        '">' +
        av(lk.n) +
        '<span class="tx"><span class="t1" style="display:block">' +
        t("sendto", phone(lk.m)) +
        '</span><span class="t2" style="display:block">' +
        t("regname", esc(nm(lk))) +
        "</span></span>" +
        ic("chev", 20) +
        "</button></div>";
    else if (lk === false)
      res =
        '<div style="margin-bottom:12px">' +
        note("warn", t("notfound")) +
        '<button class="btn sec" style="margin-top:8px" data-a="invite">' +
        t("invite") +
        "</button></div>";
    return (
      hdr(t("send_t")) +
      '<main class="body">' +
      steps(1, 4, "s_recip") +
      guide("g_recip") +
      '<div class="search">' +
      ic("search", 20) +
      '<input class="inp" id="rq" data-f="rq" data-live="1" inputmode="text" placeholder="' +
      t("search_rec") +
      '" value="' +
      esc(q) +
      '" aria-label="' +
      t("search_rec") +
      '"></div>' +
      res +
      (!q
        ? '<div class="sec-t">' +
          t("favs") +
          '</div><div class="chips scrollx" style="gap:14px">' +
          CONTACTS.filter((c) => c.fav)
            .map(
              (c) =>
                '<button data-a="pickTo" data-v="' +
                c.m +
                '" style="background:none;border:0;cursor:pointer;display:grid;justify-items:center;gap:6px;width:72px;flex:none;font-size:13px;min-height:44px">' +
                av(c.n).replace(
                  'class="av',
                  'class="av" style="width:54px;height:54px;font-size:17px" data-x="',
                ) +
                '<span style="text-align:center;line-height:1.2">' +
                esc(nm(c).split(" ")[0]) +
                "</span></button>",
            )
            .join("") +
          "</div>" +
          (recents.length
            ? '<div class="sec-t">' +
              t("recents") +
              '</div><div class="list">' +
              recents.map(crow).join("") +
              "</div>"
            : "")
        : "") +
      '<div class="sec-t">' +
      t("contacts") +
      "</div>" +
      (list.length
        ? '<div class="list">' + list.map(crow).join("") + "</div>"
        : lk === undefined
          ? '<div class="empty">' + t("noresult") + "</div>"
          : "") +
      "</main>"
    );
  };
  SCR.sendAmt = () => {
    const c = S.f.to;
    const a = amtv();
    let e = "";
    if (a > S.bal) e = "low";
    else if (a > 100000) e = "limit";
    return (
      hdr(t("send_t")) +
      '<main class="body">' +
      steps(2, 4, "s_amt") +
      guide("g_amt") +
      '<div class="card" style="display:flex;gap:12px;align-items:center;padding:10px 12px">' +
      av(c.n) +
      '<span class="tx" style="flex:1"><span class="b" style="display:block">' +
      esc(nm(c)) +
      '</span><span class="small mut">' +
      phone(c.m) +
      '</span></span><button class="lnk" data-a="back">' +
      ic("swap", 18) +
      "</button></div>" +
      '<div class="amtbox"><div class="v num ' +
      (a ? "" : "zero") +
      '" aria-live="polite">' +
      money(a, false) +
      '</div><div class="small ' +
      (e ? "" : "mut") +
      '" style="' +
      (e ? "color:#B91C1C" : "") +
      '">' +
      (e === "low"
        ? t("e_low")
        : e === "limit"
          ? t("e_limit", money(100000, false))
          : t("availx", money(S.bal))) +
      "</div>" +
      (e === "low" ? '<button class="lnk" data-a="go" data-v="load">' + t("addmoney") + "</button>" : "") +
      "</div>" +
      '<div class="chips" style="justify-content:center;margin-bottom:12px">' +
      [500, 1000, 2000, 5000]
        .map(
          (v) =>
            '<button class="chip ' +
            (a === v ? "on" : "") +
            '" data-a="setAmt" data-v="' +
            v +
            '">' +
            money(v, false) +
            "</button>",
        )
        .join("") +
      "</div>" +
      '<div class="lab" style="margin-bottom:8px">' +
      t("purpose") +
      '</div><div class="chips" style="margin-bottom:12px">' +
      ["pp_personal", "pp_family", "pp_bill", "pp_lend"]
        .map(
          (k) =>
            '<button class="chip ' +
            (S.f.pp === k ? "on" : "") +
            '" data-a="setf" data-v="pp" data-x="' +
            k +
            '">' +
            t(k) +
            "</button>",
        )
        .join("") +
      "</div>" +
      fld("remark", t("remarks"), { ph: t("remarks_ph"), max: 60 }) +
      amtpad() +
      '</main><div class="foot"><button class="btn" data-a="sendRev"' +
      (!a || e ? " disabled" : "") +
      ">" +
      t("cont") +
      "</button></div>"
    );
  };

  /* ---------- 11. REVIEW, PROCESSING, RESULT, RECEIPT ---------- */
  /* review / pin / process / result */
  SCR.review = () => {
    const x = S.txn;
    const tot = x.amount + (x.fee || 0);
    const low = x.dir === "out" && tot > S.bal;
    return (
      hdr(t("review")) +
      '<main class="body">' +
      (x.steps ? steps(3, 4, "s_verify") : "") +
      guide("g_rev") +
      '<div class="card" style="text-align:center;padding:20px 16px"><span class="av sq ' +
      (x.dir === "in" ? "g" : "") +
      '" style="width:56px;height:56px;margin:0 auto 10px">' +
      (x.person ? esc(ini(x.to.n)) : ic(x.ic || "send", 26)) +
      '</span><div class="small mut">' +
      t(x.dir === "in" ? "load_from" : "to") +
      '</div><div class="b" style="font-size:19px;line-height:1.3">' +
      esc(nm(x.to)) +
      "</div>" +
      (x.verified
        ? '<div style="margin-top:6px"><span class="pill ok">' +
          ic("check", 14) +
          t("verified") +
          "</span></div>"
        : "") +
      '<div class="num" style="font-size:34px;font-weight:700;margin-top:10px">' +
      money(x.amount) +
      "</div></div>" +
      '<div class="card" style="margin-top:12px;padding:4px 16px">' +
      x.rows
        .map((r) => '<div class="kv"><span>' + r[0] + "</span><span>" + esc(r[1]) + "</span></div>")
        .join("") +
      '<div class="kv"><span>' +
      t("fee") +
      "</span><span>" +
      (x.fee ? money(x.fee) : '<span class="pos">' + t("free") + "</span>") +
      '</span></div><div class="kv"><span class="b" style="color:var(--ink)">' +
      t("total") +
      '</span><span class="num" style="font-size:17px">' +
      money(tot) +
      "</span></div>" +
      (x.dir === "out"
        ? '<div class="kv"><span>' +
          t("from") +
          "</span><span>" +
          t("walletbal") +
          " · " +
          money(S.bal) +
          "</span></div>"
        : "") +
      "</div>" +
      '<div style="margin-top:12px">' +
      (S.frozen && x.dir === "out"
        ? note("err", t("frozen_msg"))
        : low
          ? note("err", t("e_low"))
          : note("info", t("rev_note"), "shield")) +
      '</div></main><div class="foot"><button class="btn" data-a="confirm"' +
      (low || (S.frozen && x.dir === "out") ? " disabled" : "") +
      ">" +
      ic("lock", 20) +
      t("confirm_pay") +
      '</button><button class="btn ghost" data-a="cancelTx">' +
      t("cancel") +
      "</button></div>"
    );
  };
  SCR.processing = () =>
    '<main class="body" style="display:grid;place-items:center;text-align:center"><div><div class="spin" role="status" aria-label="' +
    t("proc") +
    '"></div><h2 style="margin:22px 0 6px;font-size:20px">' +
    t("proc") +
    '</h2><p class="mut" style="margin:0">' +
    t("proc_s") +
    "</p>" +
    (S.net === "slow"
      ? '<div style="margin-top:16px;text-align:left">' + note("warn", t("proc_slow"), "wifi") + "</div>"
      : "") +
    "</div></main>";
  SCR.result = (p) => {
    const x = S.txs.find((y) => y.id === p.id);
    const st = x.status;
    const cl = st === "success" ? "ok" : st === "pending" ? "pd" : "fl";
    return (
      '<main class="body"><div class="res" aria-live="polite"><div class="circ ' +
      cl +
      '"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      (st === "success" ? IP.check : st === "pending" ? IP.clock : IP.x) +
      '"/></svg></div><h2>' +
      t(st === "success" ? (x.cat === "load" ? "r_load" : "r_ok") : st === "pending" ? "r_pd" : "r_fl") +
      '</h2><div class="big num">' +
      money(x.amount + (x.dir === "out" ? x.fee : 0)) +
      '</div><div class="mut">' +
      esc(nm(x)) +
      "</div></div>" +
      (st === "pending" ? note("warn", t("pd_msg"), "clock") : "") +
      '<div class="card" style="margin-top:14px;padding:4px 16px"><div class="kv"><span>' +
      t("txid") +
      "</span><span>" +
      x.id +
      '</span></div><div class="kv"><span>' +
      t("datetime") +
      "</span><span>" +
      fdt(x.t) +
      '</span></div><div class="kv"><span>' +
      t("status") +
      "</span><span>" +
      (st === "success" ? '<span class="pill ok">' + t("st_ok") + "</span>" : pill(st)) +
      "</span></div>" +
      (x.fee ? '<div class="kv"><span>' + t("fee") + "</span><span>" + money(x.fee) + "</span></div>" : "") +
      "</div>" +
      (st === "success" && x.dir === "out"
        ? '<p class="small mut" style="text-align:center">+' +
          nd(Math.floor(x.amount / 100)) +
          " " +
          t("points") +
          "</p>"
        : "") +
      '</main><div class="foot"><div class="row2"><button class="btn sec" data-a="go" data-v="receipt" ' +
      P({ id: x.id }) +
      ">" +
      ic("card", 20) +
      t("receipt") +
      '</button><button class="btn sec" data-a="shareTx" data-v="' +
      x.id +
      '">' +
      ic("share", 20) +
      t("share") +
      '</button></div><button class="btn" data-a="tab" data-v="home">' +
      t("done") +
      "</button></div>"
    );
  };
  function rcptText(x) {
    return [
      "Sajilo Wallet receipt",
      nm(x),
      (x.dir === "in" ? "+ " : "- ") + money(x.amount),
      t("fee") + ": " + (x.fee ? money(x.fee) : t("free")),
      t("status") + ": " + t(x.status === "success" ? "st_ok" : x.status === "pending" ? "st_pd" : "st_fl"),
      t("txid") + ": " + x.id,
      fdt(x.t),
    ].join("\n");
  }
  SCR.receipt = (p) => {
    const x = S.txs.find((y) => y.id === p.id);
    if (!x) return hdr(t("detail")) + '<main class="body"></main>';
    const st = x.status;
    const rows = [
      [t("txid"), x.id],
      [t("datetime"), fdt(x.t)],
      [x.dir === "in" ? t("fromc") : t("to"), x.party || nm(x)],
      ["", x.sub],
      [t("method"), x.cat === "load" ? nm(x).replace(/^Loaded from |बाट लोड$/g, "") : t("walletbal")],
      [t("fee"), x.fee ? money(x.fee) : t("free")],
    ];
    if (x.remark) rows.push([t("remarks").replace(/ \(.*\)/, ""), x.remark]);
    return (
      hdr(t("detail")) +
      '<main class="body"><div class="rcpt"><div class="top"><span style="display:flex;gap:8px;align-items:center" class="b"><span style="transform:scale(.6);width:30px;height:30px;display:grid;place-items:center">' +
      LOGO +
      "</span>Sajilo Wallet</span>" +
      (st === "success" ? '<span class="pill ok">' + t("st_ok") + "</span>" : pill(st)) +
      '</div><div style="text-align:center;padding:10px 0"><div class="mut small">' +
      esc(nm(x)) +
      '</div><div class="num ' +
      (x.dir === "in" && st === "success" ? "pos" : "") +
      '" style="font-size:30px;font-weight:700">' +
      (x.dir === "in" ? "+ " : "− ") +
      money(x.amount) +
      "</div></div>" +
      rows
        .filter((r) => r[1])
        .map(
          (r) =>
            '<div class="kv"><span>' + (r[0] || "&nbsp;") + "</span><span>" + esc(r[1]) + "</span></div>",
        )
        .join("") +
      (st === "failed"
        ? '<div class="kv"><span>' +
          t("reason") +
          "</span><span>" +
          esc(S.lang === "ne" ? x.reasonNe : x.reason) +
          " " +
          t("refunded") +
          "</span></div>"
        : "") +
      "</div>" +
      (st === "pending"
        ? '<div style="margin-top:12px">' +
          note("warn", t("pd_msg"), "clock") +
          '</div><button class="btn" style="margin-top:10px" data-a="checkSt" data-v="' +
          x.id +
          '">' +
          ic("refresh", 20) +
          t("checkst") +
          "</button>"
        : "") +
      '<div class="row2" style="margin-top:12px"><button class="btn sec" data-a="copyRc" data-v="' +
      x.id +
      '">' +
      ic("copy", 20) +
      t("copytext") +
      '</button><button class="btn sec" data-a="shareTx" data-v="' +
      x.id +
      '">' +
      ic("share", 20) +
      t("share") +
      '</button></div><p class="hint" style="text-align:center">' +
      t("rc_note") +
      '</p><button class="btn ghost" data-a="go" data-v="report" ' +
      P({ id: x.id }) +
      ">" +
      ic("flag", 20) +
      t("report") +
      "</button></main>"
    );
  };

  /* ---------- 12. RECEIVE & REQUEST MONEY ---------- */
  /* receive / request */
  SCR.receive = () => {
    const a = Number(S.f.qamt || 0);
    return (
      hdr(t("recv_t")) +
      '<main class="body"><p class="mut" style="margin-top:0">' +
      t("recv_s") +
      '</p><div class="qrc"><div class="b" style="font-size:18px">' +
      esc(nm(S.user)) +
      '</div><div class="small mut">' +
      phone(S.user.mobile) +
      "</div>" +
      qr(S.user.wid, a) +
      (a ? '<div class="b num" style="font-size:20px">' + money(a) + "</div>" : "") +
      '<div class="small mut">' +
      t("wid") +
      ': <b style="color:var(--ink)">' +
      S.user.wid +
      "</b></div></div>" +
      '<div style="margin-top:14px">' +
      fld("qamt", t("addamt"), { num: 1, max: 6, ph: "500", live: 1, pre: S.lang === "ne" ? "रु." : "Rs." }) +
      '</div><div class="row2"><button class="btn sec" data-a="copyId">' +
      ic("copy", 20) +
      t("copyid") +
      '</button><button class="btn sec" data-a="shareQr">' +
      ic("share", 20) +
      t("shareqr") +
      '</button></div><p class="hint">' +
      t("qrsave") +
      '</p><button class="btn" style="margin-top:8px" data-a="go" data-v="request">' +
      ic("recv", 20) +
      t("request") +
      "</button></main>"
    );
  };
  SCR.request = () =>
    hdr(t("req_t")) +
    '<main class="body"><div class="lab" style="margin-bottom:8px">' +
    t("req_from") +
    '</div><div class="list" style="margin-bottom:14px">' +
    CONTACTS.slice(0, 5)
      .map(
        (c) =>
          '<button class="it" data-a="setf" data-v="reqTo" data-x="' +
          c.m +
          '" aria-pressed="' +
          (S.f.reqTo === c.m) +
          '">' +
          av(c.n) +
          '<span class="tx"><span class="t1" style="display:block">' +
          esc(nm(c)) +
          '</span><span class="t2" style="display:block">' +
          phone(c.m) +
          "</span></span>" +
          (S.f.reqTo === c.m ? '<span style="color:var(--p)">' + ic("check") + "</span>" : "") +
          "</button>",
      )
      .join("") +
    "</div>" +
    errt("reqTo") +
    fld("reqAmt", t("amount"), { num: 1, max: 6, ph: "1000", pre: S.lang === "ne" ? "रु." : "Rs." }) +
    fld("reqNote", t("req_note"), { ph: t("remarks_ph"), max: 60 }) +
    '</main><div class="foot"><button class="btn" data-a="reqGo">' +
    t("req_send") +
    "</button></div>";

  /* ---------- 13. QR SCAN & PAY ---------- */
  /* scan */
  SCR.scan = () =>
    hdr(t("scan_t"), { noback: 1 }) +
    '<main class="body"><div class="cam"><div class="fr"><i></i><i></i><i></i><i></i></div><div class="ln"></div><div class="tools"><button data-a="flash" class="' +
    (S.f.flash ? "on" : "") +
    '" aria-label="' +
    t("flash") +
    '" aria-pressed="' +
    !!S.f.flash +
    '">' +
    ic("torch", 22) +
    '</button><label for="qrimg" aria-label="' +
    t("gallery") +
    '">' +
    ic("image", 22) +
    '</label></div><div class="ct">' +
    t("scan_c") +
    '</div></div><input type="file" id="qrimg" accept="image/*" data-file="qr" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none">' +
    '<div style="margin-top:12px">' +
    note("info", t("scan_demo"), "info") +
    '</div><div class="sec-t">' +
    t("sample_qr") +
    '</div><div class="list">' +
    MERCHANTS.map(
      (m, i) =>
        '<button class="it" data-a="scanM" data-v="' +
        i +
        '"><span class="av sq">' +
        ic("qr", 20) +
        '</span><span class="tx"><span class="t1" style="display:block">' +
        esc(nm(m)) +
        '</span><span class="t2" style="display:block">' +
        esc(m.loc) +
        "</span></span>" +
        ic("chev", 20) +
        "</button>",
    ).join("") +
    '</div><div class="row2" style="margin-top:12px"><label class="btn sec" for="qrimg" style="cursor:pointer">' +
    ic("image", 20) +
    t("gallery") +
    '</label><button class="btn sec" data-a="go" data-v="receive">' +
    ic("qr", 20) +
    t("myqr") +
    "</button></div></main>" +
    nav("scan");
  SCR.scanPay = () => {
    const m = S.f.merch;
    const a = amtv();
    const low = a > S.bal;
    return (
      hdr(t("qa_scan")) +
      '<main class="body"><div class="card" style="display:flex;gap:12px;align-items:center"><span class="av sq">' +
      ic("store", 22) +
      '</span><span style="flex:1"><span class="b" style="display:block">' +
      esc(nm(m)) +
      '</span><span class="small mut">' +
      esc(m.loc) +
      " · " +
      m.mid +
      '</span></span><span class="pill ok">' +
      ic("check", 14) +
      t("verified") +
      '</span></div><div class="amtbox"><div class="v num ' +
      (a ? "" : "zero") +
      '">' +
      money(a, false) +
      '</div><div class="small" style="' +
      (low ? "color:#B91C1C" : "color:var(--mut)") +
      '">' +
      (low ? t("e_low") : t("availx", money(S.bal))) +
      "</div></div>" +
      fld("remark", t("remarks"), { ph: t("remarks_ph"), max: 60 }) +
      amtpad() +
      '</main><div class="foot"><button class="btn" data-a="scanRev"' +
      (!a || low ? " disabled" : "") +
      ">" +
      t("cont") +
      "</button></div>"
    );
  };

  /* ---------- 14. LOAD MONEY & AGENTS ---------- */
  /* load */
  SCR.load = () => {
    const a = Number(S.f.lamt || 0);
    const sel = S.f.lbank != null ? S.f.lbank : 0;
    return (
      hdr(t("load_t")) +
      '<main class="body"><div class="lab" style="margin-bottom:8px">' +
      t("load_from") +
      "</div>" +
      (S.linked.length
        ? '<div class="list">' +
          S.linked
            .map((l, i) => {
              const b = bank(l.b);
              return (
                '<button class="it" data-a="setf" data-v="lbank" data-x="' +
                i +
                '" aria-pressed="' +
                (sel === i) +
                '"><span class="av sq">' +
                bini(b) +
                '</span><span class="tx"><span class="t1" style="display:block">' +
                esc(nm(b)) +
                '</span><span class="t2" style="display:block">' +
                t("accno") +
                " ••••" +
                nd(l.acc) +
                '</span></span><span style="width:22px;height:22px;border-radius:50%;border:2px solid ' +
                (sel === i ? "var(--p)" : "#B7C2D4") +
                ';display:grid;place-items:center">' +
                (sel === i
                  ? '<i style="width:11px;height:11px;border-radius:50%;background:var(--p)"></i>'
                  : "") +
                "</span></button>"
              );
            })
            .join("") +
          "</div>"
        : note("info", t("nolinked"))) +
      '<button class="btn ghost" style="margin-top:6px" data-a="go" data-v="banks" ' +
      P({ mode: "link" }) +
      ">" +
      ic("plus", 20) +
      t("linkbank") +
      "</button>" +
      (S.linked.length
        ? '<div class="lab" style="margin:12px 0 8px">' +
          t("amount") +
          '</div><div class="chips" style="margin-bottom:12px">' +
          [500, 1000, 2000, 5000, 10000]
            .map(
              (v) =>
                '<button class="chip ' +
                (a === v ? "on" : "") +
                '" data-a="setf" data-v="lamt" data-x="' +
                v +
                '">' +
                money(v, false) +
                "</button>",
            )
            .join("") +
          "</div>" +
          fld("lamt", t("other_amt"), { num: 1, max: 6, pre: S.lang === "ne" ? "रु." : "Rs.", live: 1 }) +
          errt("lamt") +
          note("ok", t("load_note"), "check")
        : "") +
      '<div class="sec-t">' +
      t("other_ways") +
      '</div><div class="list"><div class="it"><span class="av sq t">' +
      ic("phone", 20) +
      '</span><span class="tx"><span class="t1" style="display:block;white-space:normal">' +
      t("way_mb") +
      '</span><span class="small mut">' +
      t("way_mb2") +
      '</span></span></div><button class="it" data-a="go" data-v="agents"><span class="av sq t">' +
      ic("pin", 20) +
      '</span><span class="tx"><span class="t1" style="display:block;white-space:normal">' +
      t("way_agent") +
      '</span><span class="small mut" style="display:block">' +
      t("way_agent2") +
      "</span></span>" +
      ic("chev", 20) +
      "</button></div></main>" +
      (S.linked.length
        ? '<div class="foot"><button class="btn" data-a="loadRev"' +
          (a < 10 ? " disabled" : "") +
          ">" +
          t("cont") +
          "</button></div>"
        : "")
    );
  };
  SCR.agents = () =>
    hdr(t("ag_t")) +
    '<main class="body"><p class="mut" style="margin-top:0">' +
    t("ag_s") +
    '</p><div class="list">' +
    AGENTS.map(
      (a) =>
        '<div class="it"><span class="av sq t">' +
        ic("pin", 20) +
        '</span><span class="tx"><span class="t1" style="display:block">' +
        esc(nm(a)) +
        '</span><span class="t2" style="display:block">' +
        esc(S.lang === "ne" ? a.an : a.a) +
        " · " +
        t("open", esc(S.lang === "ne" ? a.on : a.o)) +
        '</span></span><span class="b num small">' +
        nd(a.d) +
        " km</span></div>",
    ).join("") +
    '</div><p class="hint">' +
    t("way_agent2") +
    "</p></main>";

  /* ---------- 15. BANKS: link account, bank transfer ---------- */
  /* banks */
  SCR.banks = (p) => {
    const q = (S.f.bq || "").toLowerCase();
    const list = BANKS.filter((b) => !q || b.n.toLowerCase().includes(q) || b.ne.includes(S.f.bq || ""));
    return (
      hdr(p.mode === "link" ? t("linkbank_t") : t("bank_t")) +
      '<main class="body">' +
      (p.mode === "transfer" ? steps(1, 4, "s_recip") : "") +
      '<div class="search">' +
      ic("search", 20) +
      '<input class="inp" id="bq" data-f="bq" data-live="1" placeholder="' +
      t("searchbank") +
      '" value="' +
      esc(S.f.bq || "") +
      '" aria-label="' +
      t("searchbank") +
      '"></div><div class="sec-t" style="margin-top:6px">' +
      t("choosebank") +
      '</div><div class="list">' +
      list
        .map(
          (b) =>
            '<button class="it" data-a="pickBank" data-v="' +
            b.id +
            '" ' +
            P({ mode: p.mode }) +
            '><span class="av sq" style="font-size:13px">' +
            bini(b) +
            '</span><span class="tx t1">' +
            esc(nm(b)) +
            "</span>" +
            ic("chev", 20) +
            "</button>",
        )
        .join("") +
      "</div>" +
      (list.length ? "" : '<div class="empty">' + t("nomatch") + "</div>") +
      "</main>"
    );
  };
  SCR.linkBank = (p) => {
    const b = bank(p.b);
    return (
      hdr(t("linkbank_t")) +
      '<main class="body"><div class="card" style="display:flex;gap:12px;align-items:center;margin-bottom:16px"><span class="av sq">' +
      bini(b) +
      '</span><span class="b">' +
      esc(nm(b)) +
      "</span></div>" +
      fld("acc", t("accno"), { num: 1, max: 20, ph: "01234567890123" }) +
      fld("bmob", t("bankmob"), { num: 1, max: 10, pre: "+977" }) +
      (S.f.bstage ? fld("botp", "OTP", { num: 1, max: 6 }) + note("info", t("bank_otp")) : "") +
      '</main><div class="foot"><button class="btn" data-a="linkGo" data-v="' +
      b.id +
      '">' +
      t(S.f.bstage ? "verify" : "cont") +
      "</button></div>"
    );
  };
  SCR.bankForm = (p) => {
    const b = bank(p.b);
    const a = Number(S.f.bamt || 0);
    const fee = a > 50000 ? 15 : 10;
    return (
      hdr(t("bank_t")) +
      '<main class="body">' +
      steps(2, 4, "s_amt") +
      '<div class="card" style="display:flex;gap:12px;align-items:center;margin-bottom:16px"><span class="av sq">' +
      bini(b) +
      '</span><span class="b" style="flex:1">' +
      esc(nm(b)) +
      '</span><button class="lnk" data-a="back">' +
      ic("swap", 18) +
      "</button></div>" +
      fld("acc", t("accno"), { num: 1, max: 20, ph: "01234567890123" }) +
      fld("accname", t("accname"), { ph: "Hari Thapa" }) +
      (S.f.accOk
        ? '<div style="margin:-6px 0 14px">' +
          note("ok", t("acc_ok", esc(S.f.accname || "")), "check") +
          "</div>"
        : '<button class="btn sec sm" style="margin:-4px 0 14px" data-a="checkAcc" data-v="' +
          b.id +
          '">' +
          ic("search", 18) +
          t("checkacc") +
          "</button>") +
      fld("bamt", t("amount"), { num: 1, max: 7, pre: S.lang === "ne" ? "रु." : "Rs.", live: 1 }) +
      '<p class="hint" style="margin:-8px 0 14px">' +
      t("fee_bank", money(fee, false), money(fee === 10 ? 50000 : 200000, false)) +
      "</p>" +
      fld("bpp", t("purpose"), {
        sel: ["pp_personal", "pp_family", "pp_bill", "pp_lend"],
        seln: ["pp_personal", "pp_family", "pp_bill", "pp_lend"].map((k) => t(k)),
      }) +
      fld("remark", t("remarks"), { ph: t("remarks_ph"), max: 60 }) +
      '</main><div class="foot"><button class="btn" data-a="bankRev" data-v="' +
      b.id +
      '">' +
      t("cont") +
      "</button></div>"
    );
  };

  /* ---------- 16. MOBILE RECHARGE (NTC / Ncell) ---------- */
  /* recharge */
  SCR.recharge = () => {
    const m = (S.f.rmob || "").replace(/\D/g, "");
    const op = S.f.rop || operator(m);
    const tb = S.f.rtab || "topup";
    const pk = op && PKG[op];
    const hist = S.txs.filter((x) => x.cat === "recharge").slice(0, 3);
    let opts = "";
    if (op === "other" && m.length >= 3) opts = note("warn", t("unsupported"));
    else if (tb === "topup")
      opts =
        '<div class="chips" style="margin-bottom:12px">' +
        [50, 100, 200, 500, 1000]
          .map(
            (v) =>
              '<button class="chip ' +
              (String(v) === S.f.ramt && !S.f.rpk ? "on" : "") +
              '" data-a="rAmt" data-v="' +
              v +
              '">' +
              money(v, false) +
              "</button>",
          )
          .join("") +
        "</div>" +
        fld("ramt", t("other_amt"), { num: 1, max: 5, pre: S.lang === "ne" ? "रु." : "Rs.", live: 1 });
    else if (pk)
      opts = pk[tb]
        .map((x, i) => {
          const id = tb + i;
          const parts = x[0].split(" · ");
          return (
            '<button class="pkg ' +
            (S.f.rpk === id ? "on" : "") +
            '" data-a="rPk" data-v="' +
            id +
            '" aria-pressed="' +
            (S.f.rpk === id) +
            '"><span><span class="b" style="display:block">' +
            esc(nd(parts[0])) +
            '</span><span class="small mut">' +
            t("valid", nd(x[2])) +
            '</span></span><span class="b num">' +
            money(x[1], false) +
            "</span></button>"
          );
        })
        .join("");
    else opts = '<p class="hint">' + t("e_mobile") + "</p>";
    return (
      hdr(t("rc_t")) +
      '<main class="body"><div class="fld"><label for="rmob">' +
      t("mobile") +
      '</label><div class="pre"><span>+977</span><input class="inp' +
      (S.err.rmob ? " bad" : "") +
      '" id="rmob" data-f="rmob" data-live="1" inputmode="numeric" maxlength="10" value="' +
      esc(m) +
      '" autocomplete="off"></div>' +
      errt("rmob") +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
      (op && op !== "other"
        ? '<span class="prov">' + ic("check", 14) + t("detected", OPN[op]) + "</span>"
        : "<span></span>") +
      '<button class="lnk" data-a="myNum">' +
      t("mynum") +
      "</button></div></div>" +
      '<div class="tabs" role="tablist">' +
      ["topup", "data", "voice"]
        .map(
          (k) =>
            '<button role="tab" aria-selected="' +
            (tb === k) +
            '" class="' +
            (tb === k ? "on" : "") +
            '" data-a="rTab" data-v="' +
            k +
            '">' +
            t(k) +
            "</button>",
        )
        .join("") +
      "</div>" +
      opts +
      errt("ramt") +
      (hist.length
        ? '<div class="sec-t">' +
          t("rc_hist") +
          '</div><div class="list">' +
          hist.map(txRow).join("") +
          "</div>"
        : "") +
      '</main><div class="foot"><button class="btn" data-a="rcRev">' +
      t("cont") +
      "</button></div>"
    );
  };

  /* ---------- 17. BILL PAYMENTS & BUS TICKETS ---------- */
  /* bills */
  SCR.bill = (p) => {
    const B = BILL[p.cat];
    return (
      hdr(t(B.k)) +
      '<main class="body"><div class="sec-t" style="margin-top:4px">' +
      t("chooseprov") +
      '</div><div class="list">' +
      B.prov
        .map(
          (pr) =>
            '<button class="it" data-a="go" data-v="billForm" ' +
            P({ cat: p.cat, prov: pr[0] }) +
            '><span class="av sq">' +
            ic(B.ic, 20) +
            '</span><span class="tx t1" style="white-space:normal">' +
            esc(S.lang === "ne" ? pr[2] : pr[1]) +
            "</span>" +
            ic("chev", 20) +
            "</button>",
        )
        .join("") +
      "</div></main>"
    );
  };
  SCR.billForm = (p) => {
    const B = BILL[p.cat];
    const pr = B.prov.find((x) => x[0] === p.prov);
    const pn = S.lang === "ne" ? pr[2] : pr[1];
    if (p.prov === "classic")
      return (
        hdr(pn) +
        '<main class="body"><div class="empty"><span class="av w" style="width:64px;height:64px;margin:0 auto 12px">' +
        ic("alert", 30) +
        '</span><h2 style="color:var(--ink);font-size:19px;margin:0 0 8px">' +
        t("unavail_t", esc(pn)) +
        '</h2><p style="margin:0 0 18px">' +
        t("unavail_b") +
        '</p><button class="btn sec" data-a="back">' +
        t("chooseprov") +
        "</button></div></main>"
      );
    const bl = S.f.bill;
    return (
      hdr(pn) +
      '<main class="body">' +
      B.f
        .map((k) => {
          const d = FLD[k];
          return fld(k, t("f_" + k), { sel: d.sel, ph: d.ph, num: d.num });
        })
        .join("") +
      (B.plans
        ? fld("plan", t("plan"), {
            sel: B.plans.map((x) => x[0]),
            seln: B.plans.map((x) => nd(x[0]) + " · " + money(x[1], false)),
          })
        : "") +
      (S.f.billLoading
        ? '<div class="card" style="text-align:center"><div class="spin" style="width:36px;height:36px;border-width:4px"></div><p class="mut small" style="margin:10px 0 0">' +
          t("checking") +
          "</p></div>"
        : "") +
      (bl
        ? '<div class="card" style="padding:4px 16px"><div class="kv"><span class="b" style="color:var(--ink)">' +
          t("billfor") +
          '</span><span></span></div><div class="kv"><span>' +
          t("cust") +
          "</span><span>" +
          esc(nm(S.user)) +
          '</span></div><div class="kv"><span>' +
          t("period") +
          "</span><span>" +
          esc(bl.period) +
          '</span></div><div class="kv"><span>' +
          t("due") +
          "</span><span>" +
          fdate(bl.due, true) +
          '</span></div><div class="kv"><span>' +
          t("amount") +
          '</span><span class="num" style="font-size:18px">' +
          money(bl.amount) +
          '</span></div></div><p class="hint">' +
          t("latefee") +
          "</p>"
        : "") +
      '</main><div class="foot"><button class="btn" data-a="' +
      (bl ? "billRev" : "billCheck") +
      '" ' +
      P(p) +
      (S.f.billLoading ? " disabled" : "") +
      ">" +
      (bl ? t("paybill", money(bl.amount)) : t("checkbill")) +
      "</button></div>"
    );
  };
  SCR.bus = () => {
    const seats = S.f.seats || 1;
    const fr = S.f.bfrom || "Kathmandu",
      to = S.f.bto || "Pokhara";
    const d = S.f.bdate || "tomorrow";
    const rn = S.lang === "ne" ? ROUTEN : ROUTES;
    return (
      hdr(t("bus_t")) +
      '<main class="body"><div class="row2">' +
      fld("bfrom", t("fromc"), { sel: ROUTES, seln: rn }) +
      fld("bto", t("toc"), { sel: ROUTES, seln: rn }) +
      "</div>" +
      (fr === to ? '<div style="margin:-6px 0 12px">' + note("err", t("e_same")) + "</div>" : "") +
      '<div class="lab" style="margin-bottom:8px">' +
      t("date") +
      '</div><div class="chips" style="margin-bottom:14px">' +
      ["today", "tomorrow"]
        .map(
          (k) =>
            '<button class="chip ' +
            (d === k ? "on" : "") +
            '" data-a="setf" data-v="bdate" data-x="' +
            k +
            '">' +
            t(k) +
            "</button>",
        )
        .join("") +
      '</div><div class="lab" style="margin-bottom:8px">' +
      t("seats") +
      '</div><div style="display:flex;align-items:center;gap:16px;margin-bottom:6px"><button class="ib" style="border:1.5px solid #D3DBE7" data-a="seat" data-v="-1" aria-label="Fewer seats">−</button><span class="b" style="font-size:20px" aria-live="polite">' +
      nd(seats) +
      '</span><button class="ib" style="border:1.5px solid #D3DBE7" data-a="seat" data-v="1" aria-label="More seats">' +
      ic("plus", 20) +
      "</button></div>" +
      (fr !== to
        ? '<div class="sec-t">' +
          esc(rn[ROUTES.indexOf(fr)]) +
          " → " +
          esc(rn[ROUTES.indexOf(to)]) +
          "</div>" +
          OPS.map(
            (o, i) =>
              '<button class="pkg" data-a="busPick" data-v="' +
              i +
              '"><span><span class="b" style="display:block">' +
              esc(nm(o)) +
              '</span><span class="small mut">' +
              t("dep", S.lang === "ne" ? nd(o.dep).replace("AM", "बिहान").replace("PM", "बेलुका") : o.dep) +
              '</span></span><span style="text-align:right"><span class="b num" style="display:block">' +
              money(o.p, false) +
              '</span><span class="small mut">' +
              t("perseat") +
              "</span></span></button>",
          ).join("")
        : "") +
      "</main>"
    );
  };

  /* ---------- 18. TRANSACTION HISTORY (search & filters) ---------- */
  /* history */
  SCR.history = () => {
    const f = S.f;
    const ty = f.hty || "all",
      stf = f.hst || "all",
      dt = f.hdt || "all",
      q = (f.hq || "").toLowerCase();
    const n = new Date();
    const tyf = {
      all: () => 1,
      in: (x) => x.dir === "in",
      out: (x) => x.cat === "transfer",
      pay: (x) => ["payment", "bill", "travel"].includes(x.cat),
      rc: (x) => x.cat === "recharge",
      bank: (x) => ["bank", "load"].includes(x.cat),
    };
    const list = S.txs
      .filter(tyf[ty])
      .filter((x) => stf === "all" || x.status === stf)
      .filter(
        (x) =>
          dt === "all" ||
          (dt === "d7"
            ? n - x.t < 7 * 864e5
            : x.t.getMonth() === n.getMonth() && x.t.getFullYear() === n.getFullYear()),
      )
      .filter(
        (x) =>
          !q ||
          (x.n + " " + x.ne + " " + x.id + " " + x.amount + " " + (x.sub || "")).toLowerCase().includes(q),
      );
    const mon = S.txs.filter((x) => x.status !== "failed" && x.t.getMonth() === n.getMonth());
    const inS = mon.filter((x) => x.dir === "in").reduce((a, x) => a + x.amount, 0),
      outS = mon.filter((x) => x.dir === "out").reduce((a, x) => a + x.amount + x.fee, 0);
    const groups = [];
    list.forEach((x) => {
      const k = fdate(x.t);
      const g = groups.find((g) => g.k === k);
      g ? g.x.push(x) : groups.push({ k: k, x: [x] });
    });
    const filt = ty !== "all" || stf !== "all" || dt !== "all" || q;
    return (
      hdr(t("hist_t"), { noback: 1 }) +
      '<main class="body"><div class="stat" style="margin-bottom:14px"><div class="card"><div class="small mut">' +
      t("in_m") +
      " · " +
      t("thismonth") +
      '</div><div class="b num pos" style="font-size:18px">' +
      money(inS, false) +
      '</div></div><div class="card"><div class="small mut">' +
      t("out_m") +
      " · " +
      t("thismonth") +
      '</div><div class="b num" style="font-size:18px">' +
      money(outS, false) +
      "</div></div></div>" +
      '<div class="search">' +
      ic("search", 20) +
      '<input class="inp" id="hq" data-f="hq" data-live="1" placeholder="' +
      t("search_tx") +
      '" value="' +
      esc(f.hq || "") +
      '" aria-label="' +
      t("search_tx") +
      '"></div>' +
      '<div class="chips scrollx" style="margin-bottom:10px">' +
      [
        ["all", "f_all"],
        ["in", "f_in"],
        ["out", "f_out"],
        ["pay", "f_pay"],
        ["rc", "f_rc"],
        ["bank", "f_bank"],
      ]
        .map(
          (c) =>
            '<button class="chip ' +
            (ty === c[0] ? "on" : "") +
            '" data-a="setf" data-v="hty" data-x="' +
            c[0] +
            '">' +
            t(c[1]) +
            "</button>",
        )
        .join("") +
      "</div>" +
      '<div class="row2" style="margin-bottom:6px">' +
      fld("hst", t("status"), {
        sel: ["all", "success", "pending", "failed"],
        seln: [t("f_all"), t("st_ok"), t("st_pd"), t("st_fl")],
      }) +
      fld("hdt", t("date"), { sel: ["all", "d7", "month"], seln: [t("anytime"), t("d7"), t("thismonth")] }) +
      "</div>" +
      (groups.length
        ? groups
            .map(
              (g) =>
                '<div class="sec-t" style="margin-top:10px">' +
                g.k +
                '</div><div class="list">' +
                g.x.map(txRow).join("") +
                "</div>",
            )
            .join("")
        : '<div class="empty"><span class="av" style="width:64px;height:64px">' +
          ic("clock", 28) +
          "</span>" +
          (S.txs.length ? t("notx") : t("notx_new")) +
          (filt
            ? '<div><button class="btn sec sm" style="margin:14px auto 0" data-a="clearF">' +
              t("clearf") +
              "</button></div>"
            : '<div><button class="btn sm" style="margin:14px auto 0" data-a="go" data-v="load">' +
              t("addmoney") +
              "</button></div>") +
          "</div>") +
      "</main>" +
      nav("history")
    );
  };

  /* ---------- 19. REWARDS & CASHBACK ---------- */
  /* rewards */
  SCR.rewards = () => {
    const tb = S.f.rwt || "off";
    return (
      hdr(t("rw_t")) +
      '<main class="body"><div class="bal" style="background:linear-gradient(135deg,#0F766E,#13A696)"><div class="lbl">' +
      t("points") +
      '</div><div class="amt num">' +
      nd(grp(S.points)) +
      '</div><div class="wid">' +
      t("pts_s") +
      '</div><div style="height:12px"></div><button class="btn" style="background:#fff;color:#0F766E;position:relative;z-index:1" data-a="redeem"' +
      (S.points < 500 ? " disabled" : "") +
      ">" +
      t("redeem", money(50, false)) +
      "</button>" +
      (S.points < 500 ? '<div class="wid" style="margin-top:6px">' + t("need500") + "</div>" : "") +
      "</div>" +
      '<div class="tabs" style="margin-top:16px" role="tablist">' +
      [
        ["off", "rw_offers"],
        ["ref", "rw_ref"],
        ["his", "rw_hist"],
      ]
        .map(
          (k) =>
            '<button role="tab" aria-selected="' +
            (tb === k[0]) +
            '" class="' +
            (tb === k[0] ? "on" : "") +
            '" data-a="setf" data-v="rwt" data-x="' +
            k[0] +
            '">' +
            t(k[1]) +
            "</button>",
        )
        .join("") +
      "</div>" +
      (tb === "off"
        ? '<div class="list">' +
          OFFERS.map(
            (o) =>
              '<div class="it"><span class="av sq ' +
              (o[2] === "c" ? "w" : "t") +
              '">' +
              ic(o[3], 20) +
              '</span><span class="tx"><span class="t1" style="display:block;white-space:normal">' +
              t(o[0]) +
              '</span><span class="t2" style="display:block">' +
              t(o[1]) +
              "</span></span>" +
              (S.offers[o[0]]
                ? '<span class="pill ok">' + t("active") + "</span>"
                : '<button class="btn sec sm" data-a="actOffer" data-v="' +
                  o[0] +
                  '">' +
                  t("activate") +
                  "</button>") +
              "</div>",
          ).join("") +
          "</div>"
        : tb === "ref"
          ? '<div class="card" style="text-align:center"><div class="small mut">' +
            t("refcode") +
            '</div><div style="font-size:28px;font-weight:700;letter-spacing:2px;margin:6px 0 12px">' +
            S.user.ref +
            '</div><button class="btn sec" data-a="copyRef">' +
            ic("copy", 20) +
            t("copycode") +
            '</button><p class="small mut" style="text-align:left;white-space:pre-line">' +
            t("ref_steps").replace(/  /g, "\n") +
            "</p></div>"
          : '<div class="list">' +
            (S.rwh.length
              ? S.rwh
                  .map(
                    (h) =>
                      '<div class="it"><span class="av sq ' +
                      (h.p > 0 ? "g" : "") +
                      '">' +
                      ic(h.p > 0 ? "gift" : "swap", 20) +
                      '</span><span class="tx"><span class="t1" style="display:block">' +
                      esc(S.lang === "ne" ? h.dn : h.d) +
                      '</span><span class="t2" style="display:block">' +
                      fdate(h.t, true) +
                      '</span></span><span class="b num ' +
                      (h.p > 0 ? "pos" : "") +
                      '">' +
                      (h.p > 0 ? "+" : "−") +
                      nd(Math.abs(h.p)) +
                      "</span></div>",
                  )
                  .join("")
              : '<div class="empty">—</div>') +
            "</div>") +
      "</main>"
    );
  };

  /* ---------- 20. PROFILE, KYC, LIMITS, DEMO SETTINGS ---------- */
  /* profile */
  function setRow(icn, label, a, v, right, p) {
    return (
      '<button class="it" data-a="' +
      a +
      '" data-v="' +
      (v || "") +
      '" ' +
      (p ? P(p) : "") +
      '><span class="av sq">' +
      ic(icn, 20) +
      '</span><span class="tx t1">' +
      label +
      "</span>" +
      (right || ic("chev", 20)) +
      "</button>"
    );
  }
  function tRow(icn, label, sub, tg) {
    return (
      '<div class="it"><span class="av sq">' +
      ic(icn, 20) +
      '</span><span class="tx"><span class="t1" style="display:block;white-space:normal">' +
      label +
      "</span>" +
      (sub ? '<span class="t2" style="display:block;white-space:normal">' + sub + "</span>" : "") +
      "</span>" +
      tg +
      "</div>"
    );
  }
  SCR.profile = () => {
    const u = S.user;
    const k = u.kyc;
    return (
      hdr(t("prof"), { noback: 1 }) +
      '<main class="body"><div class="card" style="display:flex;gap:14px;align-items:center"><span class="av" style="width:60px;height:60px;font-size:20px">' +
      esc(ini(nm(u))) +
      '</span><span style="flex:1"><span class="b" style="display:block;font-size:18px">' +
      esc(nm(u)) +
      '</span><span class="small mut" style="display:block">' +
      phone(u.mobile) +
      '</span><button class="lnk" style="min-height:32px;padding:0" data-a="copyId">' +
      u.wid +
      " " +
      ic("copy", 14) +
      "</button></span></div>" +
      '<div style="margin-top:10px">' +
      (k === "verified"
        ? '<span class="pill ok">' + ic("shield", 14) + t("kyc_ok") + "</span>"
        : k === "review"
          ? '<span class="pill pd">' + ic("clock", 14) + t("kyc_rev") + "</span>"
          : '<button class="btn sec" data-a="go" data-v="kyc">' +
            ic("shield", 20) +
            t("dokyc") +
            "</button>") +
      "</div>" +
      '<div class="sec-t">' +
      t("acct") +
      '</div><div class="list">' +
      setRow("user", t("personal"), "go", "personal") +
      setRow("bank", t("linked"), "go", "linked") +
      setRow("chat", t("saved"), "go", "send") +
      setRow("star", t("favsv"), "go", "favs") +
      setRow("card", t("limits"), "go", "limits") +
      setRow("gift", t("rw_t"), "go", "rewards") +
      "</div>" +
      '<div class="sec-t">' +
      t("prefs") +
      '</div><div class="list"><div class="it"><span class="av sq">' +
      ic("globe", 20) +
      '</span><span class="tx t1">' +
      t("language") +
      '</span><span class="tabs" style="margin:0;width:150px">' +
      ["ne", "en"]
        .map(
          (l) =>
            '<button class="' +
            (S.lang === l ? "on" : "") +
            '" data-a="lang" data-v="' +
            l +
            '">' +
            (l === "ne" ? "नेपाली" : "English") +
            "</button>",
        )
        .join("") +
      "</span></div>" +
      tRow("star", t("simple_on"), t("simple_d"), tgl(S.simple, "simple", "", t("simple_on"))) +
      setRow("bell", t("notifs"), "go", "nset") +
      "</div>" +
      '<div class="sec-t">' +
      t("security") +
      '</div><div class="list">' +
      setRow("shield", t("security"), "go", "security") +
      setRow("help", t("help"), "go", "help") +
      setRow("logout", t("lockapp"), "lockApp", "", "<span></span>") +
      setRow("settings", t("demo_t"), "go", "demo") +
      '</div><p class="hint" style="text-align:center;margin-top:16px">Sajilo Wallet · v1.0 prototype</p></main>' +
      nav("profile")
    );
  };
  SCR.personal = () =>
    hdr(t("personal")) +
    '<main class="body">' +
    fld("pname", t("fullname")) +
    fld("pemail", t("email")) +
    fld("paddr", t("address")) +
    fld("pprov", t("province"), { sel: PROVS, seln: S.lang === "ne" ? PROVN : PROVS }) +
    '<div class="fld"><span class="lab">' +
    t("mobile") +
    '</span><div class="inp" style="display:flex;align-items:center;background:#EEF2F8">+977 ' +
    phone(S.user.mobile) +
    '</div></div></main><div class="foot"><button class="btn" data-a="savePersonal">' +
    t("save") +
    "</button></div>";
  SCR.linked = () =>
    hdr(t("linked")) +
    '<main class="body">' +
    (S.linked.length
      ? '<div class="list">' +
        S.linked
          .map((l, i) => {
            const b = bank(l.b);
            return (
              '<div class="it"><span class="av sq">' +
              bini(b) +
              '</span><span class="tx"><span class="t1" style="display:block">' +
              esc(nm(b)) +
              '</span><span class="t2" style="display:block">••••' +
              nd(l.acc) +
              '</span></span><button class="btn ghost sm" data-a="unlink" data-v="' +
              i +
              '">' +
              t("unlink") +
              "</button></div>"
            );
          })
          .join("") +
        "</div>"
      : note("info", t("nolinked"))) +
    '<button class="btn sec" style="margin-top:12px" data-a="go" data-v="banks" ' +
    P({ mode: "link" }) +
    ">" +
    ic("plus", 20) +
    t("linkbank") +
    "</button></main>";
  SCR.limits = () => {
    const sentToday = S.txs
      .filter((x) => sameDay(x.t, new Date()) && x.dir === "out" && x.status !== "failed")
      .reduce((a, x) => a + x.amount, 0);
    const rows = [
      ["lim_send", 100000, 500000],
      ["lim_bank", 100000, 1000000],
      ["lim_load", 100000, 1000000],
    ];
    return (
      hdr(t("limits")) +
      '<main class="body">' +
      rows
        .map(
          (r, i) =>
            '<div class="card" style="margin-bottom:10px"><div class="b">' +
            t(r[0]) +
            '</div><div class="small mut">' +
            t("perday", money(r[1], false)) +
            " · " +
            t("permonth", money(r[2], false)) +
            "</div>" +
            (i === 0
              ? '<div class="steps" style="margin:10px 0 0"><div class="small mut">' +
                t("usedtoday", money(sentToday, false)) +
                '</div><div class="bar"><i style="width:' +
                Math.min(100, (sentToday / r[1]) * 100) +
                '%"></i></div></div>'
              : "") +
            "</div>",
        )
        .join("") +
      note("info", t("lim_note")) +
      "</main>"
    );
  };
  SCR.nset = () =>
    hdr(t("notifs")) +
    '<main class="body"><div class="list">' +
    [
      ["tx", "n_tx", "bell"],
      ["offers", "n_offers", "gift"],
      ["bill", "n_bill", "bolt"],
      ["sms", "n_sms", "chat"],
    ]
      .map((r) => tRow(r[2], t(r[1]), "", tgl(S.nset[r[0]], "nsetT", r[0], t(r[1]))))
      .join("") +
    "</div></main>";
  SCR.kyc = () =>
    hdr(t("kyc_t")) +
    '<main class="body">' +
    note("info", t("a4")) +
    '<div style="height:14px"></div>' +
    fld("doct", t("doctype"), { sel: ["cit", "nid", "pass"], seln: [t("cit"), t("nid"), t("pass")] }) +
    fld("docno", t("docno"), { ph: "27-01-76-04512" }) +
    '<div class="fld"><span class="lab">' +
    t("docphoto") +
    '</span><label class="btn sec" for="kycimg" style="cursor:pointer">' +
    ic(S.kycDoc ? "check" : "image", 20) +
    (S.kycDoc ? esc(S.kycDoc) : t("docphoto")) +
    '</label><input type="file" id="kycimg" accept="image/*" data-file="kyc" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none">' +
    errt("kycimg") +
    '</div></main><div class="foot"><button class="btn" data-a="kycGo">' +
    t("submit") +
    "</button></div>";

  SCR.demo = () =>
    hdr(t("demo_t")) +
    '<main class="body"><p class="mut" style="margin-top:0">' +
    t("demo_s") +
    '</p><div class="lab" style="margin-bottom:8px">' +
    t("demo_net") +
    '</div><div class="tabs">' +
    [
      ["normal", "net_n"],
      ["slow", "net_s"],
      ["offline", "net_o"],
    ]
      .map(
        (n) =>
          '<button class="' +
          (S.net === n[0] ? "on" : "") +
          '" data-a="setNet" data-v="' +
          n[0] +
          '">' +
          t(n[1]) +
          "</button>",
      )
      .join("") +
    '</div><div class="list" style="margin-top:6px">' +
    setRow("clock", t("demo_exp"), "expire", "", "<span></span>") +
    setRow("refresh", t("demo_reset"), "resetDemo", "", "<span></span>") +
    '</div><div class="card" style="margin-top:14px"><div class="b" style="margin-bottom:4px">' +
    t("demo_codes") +
    '</div><div class="mut">' +
    t("demo_otp_note") +
    "</div>" +
    [
      ["Sita", "9841234567", "1234"],
      ["Ram", "9851023456", "1111"],
      ["Anisha", "9806543210", "2222"],
      ["Bikash", "9860011223", "3333"],
    ]
      .map(
        (u) =>
          '<div class="mut" style="margin-top:4px">' +
          u[0] +
          ' · <b style="color:var(--ink)">' +
          nd(u[1]) +
          '</b> · PIN <b style="color:var(--ink)">' +
          nd(u[2]) +
          "</b></div>",
      )
      .join("") +
    '<div class="mut" style="margin-top:8px">' +
    t("demo_admin_note") +
    "</div></div></main>";

  /* ---------- 21. SECURITY CENTER ---------- */
  /* security */
  SCR.security = () =>
    hdr(t("security")) +
    '<main class="body"><div class="card" style="display:flex;gap:12px;align-items:center;background:' +
    (S.frozen ? "#FDE8E8" : "#E7F6EC") +
    ';box-shadow:none"><span class="av ' +
    (S.frozen ? "e" : "g") +
    '">' +
    ic(S.frozen ? "lock" : "shield", 22) +
    '</span><span><span class="b" style="display:block">' +
    (S.frozen ? t("frozen_ok") : t("sec_ok")) +
    '</span><span class="small" style="color:#334155">' +
    (S.frozen ? t("frozen_msg") : t("sec_s")) +
    "</span></span></div>" +
    '<div class="list" style="margin-top:14px">' +
    setRow("key", t("chpin"), "chPin") +
    tRow("finger", t("biolog"), "", tgl(S.bio, "tbio", "", t("biolog"))) +
    tRow("lock", t("txpin"), t("txpin_s"), tgl(true, "none", "", t("txpin"), 1)) +
    tRow("eyeoff", t("hidebal"), "", tgl(S.hide, "hide", "", t("hidebal"))) +
    "</div>" +
    '<div class="list" style="margin-top:14px">' +
    setRow("clock", t("logins"), "go", "logins") +
    setRow("device", t("devices"), "go", "devices") +
    setRow("eye", t("privacy"), "go", "privacy") +
    setRow("alert", t("fraud"), "go", "fraud") +
    setRow("flag", t("suspicious"), "go", "report", null, { type: "it5" }) +
    "</div>" +
    '<button class="btn ' +
    (S.frozen ? "" : "danger") +
    '" style="margin-top:16px" data-a="' +
    (S.frozen ? "unfreeze" : "askFreeze") +
    '">' +
    ic(S.frozen ? "refresh" : "lock", 20) +
    t(S.frozen ? "unfreeze" : "freeze") +
    "</button></main>";
  SCR.changePin = () => {
    const st = S.f.cst || 0;
    return (
      hdr(t("chpin")) +
      '<main class="body" style="text-align:center"><h2 style="font-size:21px;margin:20px 0 4px">' +
      t(["oldpin", "newpin", "newpin2"][st]) +
      "</h2>" +
      steps(st + 1, 3, "chpin").replace(
        'class="steps"',
        'class="steps" style="max-width:220px;margin:8px auto"',
      ) +
      pins() +
      '</main><div class="kpw">' +
      kp(false) +
      "</div>"
    );
  };
  SCR.logins = () =>
    hdr(t("logins")) +
    '<main class="body"><div class="list">' +
    (S.logins && S.logins.length
      ? S.logins.map((l, i) => [l.dev + (i === 0 ? " · " + t("thisdev") : ""), "IP " + l.ip, l.t])
      : [[S.devices[0].n + " · " + t("thisdev"), S.devices[0].loc, new Date()]])
      .map(
        (r) =>
          '<div class="it"><span class="av sq">' +
          ic("device", 20) +
          '</span><span class="tx"><span class="t1" style="display:block">' +
          esc(r[0]) +
          '</span><span class="t2" style="display:block">' +
          esc(r[1]) +
          " · " +
          fdt(r[2]) +
          "</span></span></div>",
      )
      .join("") +
    '</div><button class="btn ghost" style="margin-top:12px" data-a="go" data-v="report" ' +
    P({ type: "it4" }) +
    ">" +
    t("suspicious") +
    "</button></main>";
  SCR.devices = () =>
    hdr(t("devices")) +
    '<main class="body"><div class="list">' +
    S.devices
      .map(
        (d, i) =>
          '<div class="it"><span class="av sq">' +
          ic("phone", 20) +
          '</span><span class="tx"><span class="t1" style="display:block">' +
          esc(d.n) +
          '</span><span class="t2" style="display:block">' +
          (d.cur ? t("thisdev") : esc(d.loc) + " · " + fdate(d.t, true)) +
          "</span></span>" +
          (d.cur
            ? '<span class="pill in">' + t("active") + "</span>"
            : '<button class="btn ghost sm" data-a="rmDev" data-v="' + i + '">' + t("unlink") + "</button>") +
          "</div>",
      )
      .join("") +
    "</div></main>";
  SCR.privacy = () =>
    hdr(t("privacy")) +
    '<main class="body"><div class="list">' +
    [
      ["find", "pv_find", "user"],
      ["name", "pv_name", "eye"],
      ["mkt", "pv_mkt", "chat"],
    ]
      .map((r) => tRow(r[2], t(r[1]), "", tgl(S.priv[r[0]], "privT", r[0], t(r[1]))))
      .join("") +
    '</div><button class="btn ghost" style="margin-top:12px" data-a="sheet" data-v="terms">' +
    t("readterms") +
    "</button></main>";
  SCR.fraud = () =>
    hdr(t("fraud")) +
    '<main class="body"><div class="list">' +
    ["fr1", "fr2", "fr3", "fr4"]
      .map(
        (k, i) =>
          '<div class="it" style="align-items:flex-start"><span class="av sq w">' +
          nd(i + 1) +
          '</span><span class="tx" style="font-size:15px;padding-top:8px">' +
          t(k) +
          "</span></div>",
      )
      .join("") +
    '</div><button class="btn" style="margin-top:14px" data-a="go" data-v="report" ' +
    P({ type: "it5" }) +
    ">" +
    ic("flag", 20) +
    t("reportfr") +
    "</button></main>";

  /* ---------- 22. HELP, CHAT, REPORTS ---------- */
  /* help */
  SCR.help = () => {
    const q = (S.f.fq || "").toLowerCase();
    const qs = ["1", "2", "3", "4", "5", "6"].filter(
      (i) => !q || (L["q" + i].join(" ") + L["a" + i].join(" ")).toLowerCase().includes(q),
    );
    return (
      hdr(t("help_t")) +
      '<main class="body"><div class="search">' +
      ic("search", 20) +
      '<input class="inp" id="fq" data-f="fq" data-live="1" placeholder="' +
      t("searchhelp") +
      '" value="' +
      esc(S.f.fq || "") +
      '" aria-label="' +
      t("searchhelp") +
      '"></div>' +
      '<div class="sv" style="margin-bottom:6px">' +
      [
        ["chat", "chat", "chat"],
        ["flag", "reporttx", "report"],
        ["alert", "reportfr", "fraud"],
        ["phone", "lost", "lost"],
        ["refresh", "recovery", "recovery"],
        ["bell", "callback", "cb"],
      ]
        .map(
          (h) =>
            '<button data-a="' +
            (h[2] === "cb" ? "callback" : "go") +
            '" data-v="' +
            h[2] +
            '"><span class="ic-c t">' +
            ic(h[0], 22) +
            "</span><span>" +
            t(h[1]) +
            "</span></button>",
        )
        .join("") +
      "</div>" +
      '<div class="sec-t">' +
      t("faq") +
      "</div>" +
      (qs.length
        ? qs
            .map(
              (i) =>
                '<details class="faq"><summary>' +
                t("q" + i) +
                ic("chev", 18) +
                "</summary><p>" +
                t("a" + i) +
                "</p></details>",
            )
            .join("")
        : '<div class="empty">' +
          t("nofaq") +
          '<div><button class="btn sm" style="margin:12px auto 0" data-a="go" data-v="chat">' +
          t("chat") +
          "</button></div></div>") +
      "</main>"
    );
  };
  SCR.chat = () => {
    if (!S.chat.length) S.chat = [{ me: 0, k: "chat_hi" }];
    return (
      hdr(t("chat"), { right: '<span class="pill ok" style="margin-right:8px">● Online</span>' }) +
      '<main class="body" id="chatb" style="background:#EEF2F7;padding-top:10px">' +
      S.chat
        .map(
          (m) =>
            '<div class="bub ' +
            (m.me ? "me" : "them") +
            '">' +
            (m.k ? t(m.k, ...(m.a || [])) : esc(m.txt)) +
            "</div>",
        )
        .join("") +
      (S.typing ? '<div class="bub them" style="animation:pulse 1s infinite">…</div>' : "") +
      '</main><div class="foot" style="gap:8px"><div class="chips scrollx">' +
      ["cq1", "cq2", "cq3"]
        .map((k) => '<button class="chip" data-a="quick" data-v="' + k + '">' + t(k) + "</button>")
        .join("") +
      '</div><form data-form="chat" style="display:flex;gap:8px"><input class="inp" id="cmsg" data-f="cmsg" placeholder="' +
      t("chat_ph") +
      '" value="' +
      esc(S.f.cmsg || "") +
      '" aria-label="' +
      t("chat_ph") +
      '" autocomplete="off"><button class="btn" style="width:auto" aria-label="' +
      t("sendmsg") +
      '">' +
      ic("send", 20) +
      "</button></form></div>"
    );
  };
  SCR.report = (p) => {
    const txs = S.txs.slice(0, 6);
    const sel = S.f.rtx || p.id || "";
    const ty = S.f.rty || p.type || "";
    return (
      hdr(t("rep_t")) +
      '<main class="body"><div class="lab" style="margin-bottom:8px">' +
      t("rep_type") +
      '</div><div class="list" style="margin-bottom:6px">' +
      ["it1", "it2", "it3", "it4", "it5"]
        .map(
          (k) =>
            '<button class="it" data-a="setf" data-v="rty" data-x="' +
            k +
            '" aria-pressed="' +
            (ty === k) +
            '" style="min-height:52px"><span class="tx t1" style="white-space:normal;font-weight:500">' +
            t(k) +
            "</span>" +
            (ty === k ? '<span style="color:var(--p)">' + ic("check") + "</span>" : "") +
            "</button>",
        )
        .join("") +
      "</div>" +
      errt("rty") +
      (ty !== "it5"
        ? '<div class="lab" style="margin:12px 0 8px">' +
          t("rep_which") +
          "</div>" +
          fld("rtx", "", {
            sel: txs.map((x) => x.id),
            seln: txs.map((x) => nm(x) + " · " + money(x.amount, false) + " · " + fdate(x.t)),
          }).replace('<label for="rtx"></label>', "")
        : "") +
      '<div class="fld"><label for="rdesc">' +
      t("rep_desc") +
      '</label><textarea class="inp" id="rdesc" data-f="rdesc" style="height:96px;padding:12px" maxlength="300">' +
      esc(S.f.rdesc || "") +
      '</textarea></div></main><div class="foot"><button class="btn" data-a="repGo" data-v="' +
      esc(sel) +
      '">' +
      t("submit") +
      "</button></div>"
    );
  };
  SCR.lost = () =>
    hdr(t("lost")) +
    '<main class="body">' +
    note("warn", t("lost_b")) +
    '<div class="list" style="margin-top:12px">' +
    ["lost1", "lost2", "lost3"]
      .map(
        (k, i) =>
          '<div class="it"><span class="av sq w">' +
          nd(i + 1) +
          '</span><span class="tx" style="font-size:15px">' +
          t(k) +
          "</span></div>",
      )
      .join("") +
    '</div><button class="btn ' +
    (S.frozen ? "sec" : "danger") +
    '" style="margin-top:14px" data-a="' +
    (S.frozen ? "none" : "askFreeze") +
    '"' +
    (S.frozen ? " disabled" : "") +
    ">" +
    ic("lock", 20) +
    (S.frozen ? t("frozen_ok") : t("freeze")) +
    "</button></main>";
  SCR.recovery = () =>
    hdr(t("recovery")) +
    '<main class="body"><div class="list">' +
    ["rec1", "rec2", "rec3"]
      .map(
        (k, i) =>
          '<div class="it"><span class="av sq t">' +
          nd(i + 1) +
          '</span><span class="tx" style="font-size:15px">' +
          t(k) +
          "</span></div>",
      )
      .join("") +
    '</div><button class="btn" style="margin-top:14px" data-a="forgot">' +
    t("startrec") +
    '</button><button class="btn ghost" style="margin-top:6px" data-a="go" data-v="chat">' +
    t("chat") +
    "</button></main>";

  /* ---------- 23. BOTTOM SHEETS & TOASTS ---------- */
  /* sheets */
  function sheetHtml() {
    const s = S.sheet;
    if (!s) return "";
    let b = "";
    if (s.type === "pin") {
      const x = S.txn;
      b =
        '<h2 style="text-align:center">' +
        t("pin_t") +
        '</h2><p class="mut" style="text-align:center;margin:0">' +
        t("pin_s", money(x.amount + (x.fee || 0))) +
        "</p>" +
        pins() +
        kp(true);
    } else if (s.type === "offline")
      b =
        '<span class="av" style="width:56px;height:56px;background:#17243A;color:#fff;margin-bottom:10px">' +
        ic("offline", 26) +
        "</span><h2>" +
        t("off_t") +
        '</h2><p class="mut">' +
        t("off_b") +
        '</p><button class="btn" data-a="closeSheet">' +
        t("ok") +
        "</button>";
    else if (s.type === "terms")
      b =
        "<h2>" +
        t("terms_t") +
        '</h2><p style="white-space:pre-line;color:#334155">' +
        t("terms_b") +
        '</p><button class="btn" data-a="closeSheet">' +
        t("gotit") +
        "</button>";
    else if (s.type === "freeze")
      b =
        '<span class="av e" style="width:56px;height:56px;margin-bottom:10px">' +
        ic("lock", 26) +
        "</span><h2>" +
        t("freeze_t") +
        '</h2><p class="mut">' +
        t("freeze_b") +
        '</p><div style="display:grid;gap:8px"><button class="btn danger" data-a="doFreeze">' +
        t("freeze") +
        '</button><button class="btn ghost" data-a="closeSheet">' +
        t("cancel") +
        "</button></div>";
    else if (s.type === "info")
      b =
        "<h2>" +
        s.title +
        '</h2><p class="mut">' +
        s.msg +
        '</p><button class="btn" data-a="closeSheet">' +
        t("ok") +
        "</button>";
    return (
      '<div class="ov" data-a="' +
      (s.type === "pin" ? "" : "closeSheet") +
      '" data-ov="1"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' +
      b +
      "</div></div>"
    );
  }
  function toastHtml() {
    return S.toast
      ? '<div class="toast ' +
          S.toast.tone +
          '" role="status">' +
          ic(S.toast.tone === "err" ? "alert" : "check", 20) +
          "<span>" +
          S.toast.msg +
          "</span></div>"
      : "";
  }

  /* ---------- 24. RENDER LOOP ---------- */
  /* render */
  let lastKey = null;
  const NOBANNER = ["splash", "welcome", "login", "otp", "setpin", "profileSetup", "lock"];
  function render() {
    const cur = top();
    const fn = SCR[cur.s];
    const ae = document.activeElement;
    const aid = ae && app.contains(ae) ? ae.id : null;
    let ss = null;
    try {
      ss = ae && ae.selectionStart;
    } catch (e) {}
    const ob = app.querySelector(".body");
    const same = lastKey === cur.key;
    const st = same && ob ? ob.scrollTop : 0;
    document.documentElement.lang = S.lang;
    app.className = S.simple ? "simple" : "";
    app.innerHTML =
      '<div class="scr ' +
      (same ? "" : S.dir === "b" ? "anim-b" : "anim-f") +
      '">' +
      fn(cur.p || {}) +
      "</div>" +
      sheetHtml() +
      toastHtml();
    if (S.net !== "normal" && !NOBANNER.includes(cur.s)) {
      const hd = app.querySelector(".hd");
      const html =
        '<div class="net ' +
        (S.net === "slow" ? "slow" : "off") +
        '" role="status">' +
        ic(S.net === "slow" ? "wifi" : "offline", 18) +
        "<span>" +
        t(S.net === "slow" ? "net_slow" : "net_off") +
        "</span></div>";
      if (hd) hd.insertAdjacentHTML("afterend", html);
      else app.querySelector(".scr").insertAdjacentHTML("afterbegin", html);
    }
    const nb = app.querySelector(".body");
    if (nb) {
      nb.scrollTop = same ? st : 0;
      if (cur.s === "chat") nb.scrollTop = nb.scrollHeight;
    }
    if (aid) {
      const el = document.getElementById(aid);
      if (el) {
        el.focus();
        try {
          if (ss != null) el.setSelectionRange(ss, ss);
        } catch (e) {}
      }
    }
    lastKey = cur.key;
  }

  /* ---------- 25. PIN LOGIC: check, 3 tries, 30 s lockout (trust) ---------- */
  /* PIN logic */
  function pinCtx() {
    if (S.sheet && S.sheet.type === "pin") return "pay";
    const s = top().s;
    if (s === "lock") return "lock";
    if (s === "setpin") return S.f.pinStage || "set1";
    if (s === "changePin") return "chg" + (S.f.cst || 0);
    return null;
  }
  function wrongPin() {
    S.tries--;
    S.pb = "";
    if (S.tries <= 0) {
      S.pinLock = Date.now() + 30000;
      S.pinErr = t("pin_locked");
      S.tries = 3;
      setTimeout(() => {
        S.pinErr = "";
        render();
      }, 30000);
    } else S.pinErr = t("pin_wrong", nd(S.tries));
    render();
  }
  async function pinDone(c) {
    const v = S.pb;
    if (c === "pay") {
      // the server checks the PIN (stored only as a hash)
      const d = await api("/api/pin/verify", { pin: v });
      if (d.ok) {
        S.sheet = null;
        S.pb = "";
        S.tries = 3;
        startProcess();
      } else srvPinFail(d);
      return;
    }
    if (c === "lock") {
      // log in: mobile + PIN are checked by the server, which records the login
      const d = await api("/api/login", { mobile: S.user.mobile, pin: v });
      if (d.ok) {
        applyState(d);
        S.pb = "";
        S.tries = 3;
        tab("home");
        toast(t("welcome_back"));
      } else srvPinFail(d);
      return;
    }
    if (c === "set1") {
      if (/^(\d)\1{3}$/.test(v) || (v === "1234" && false)) {
        S.pb = "";
        S.pinErr = t("setpin_s");
        render();
        return;
      }
      S.f.p1 = v;
      S.pb = "";
      S.f.pinStage = "set2";
      render();
      return;
    }
    if (c === "set2") {
      if (v === S.f.p1) {
        S.pin = v;
        S.pb = "";
        if (S.f.resetting) {
          const d = await api("/api/pin/reset", { mobile: S.f.mobile, new_pin: v });
          if (!d.ok) {
            S.pinErr = srvMsg(d.error);
            return render();
          }
          applyState(d);
          S.f = {};
          tab("home");
          toast(t("pin_changed"));
        } else {
          S.f.newPin = v;
          S.f.pinStage = "set1";
          S.f.prov = "Bagmati";
          go("profileSetup");
        }
      } else {
        S.pb = "";
        S.f.pinStage = "set1";
        S.pinErr = t("pin_mismatch");
        render();
      }
      return;
    }
    if (c === "chg0") {
      const d = await api("/api/pin/verify", { pin: v });
      if (d.ok) {
        S.pb = "";
        S.f.cst = 1;
        S.tries = 3;
        render();
      } else srvPinFail(d);
      return;
    }
    if (c === "chg1") {
      S.f.np = v;
      S.pb = "";
      S.f.cst = 2;
      render();
      return;
    }
    if (c === "chg2") {
      if (v === S.f.np) {
        const d = await api("/api/pin/change", { new_pin: v });
        S.pb = "";
        S.f.cst = 0;
        if (!d.ok) {
          back();
          return toast(srvMsg(d.error));
        }
        S.pin = v;
        back();
        toast(t("pin_changed"));
      } else {
        S.pb = "";
        S.f.cst = 1;
        S.pinErr = t("pin_mismatch");
        render();
      }
    }
  }

  /* ---------- 26. TRANSACTION ENGINE: pending on slow network (no double payment) ---------- */
  /* transactions */
  function startProcess() {
    if (S.net === "offline") {
      S.sheet = { type: "offline" };
      render();
      return;
    }
    go("processing");
    const slow = S.net === "slow";
    setTimeout(() => finish(slow ? "pending" : "success"), slow ? 3800 : 1500);
  }
  async function finish(st) {
    const x = S.txn;
    if (!x) return;
    // the server saves the transaction and updates the balances in the database
    const d = await api("/api/tx", {
      dir: x.dir,
      cat: x.cat,
      ic: x.ic,
      party: x.party || x.to.n,
      party_ne: x.to.ne,
      party_mobile: x.person ? x.to.m : null,
      sub: x.sub,
      amount: x.amount,
      fee: x.fee || 0,
      remark: x.remark,
      network: st === "pending" ? "slow" : "normal",
    });
    if (!d.ok) {
      S.stack = [{ s: "home", p: {}, key: ++K }];
      S.txn = null;
      S.f = {};
      render();
      return toast(srvMsg(d.error));
    }
    applyState(d);
    const rec = S.txs.find((y) => y.id === d.tx.id);
    S.notifs.unshift({
      i: x.dir === "in" ? "wadd" : "check",
      t1: x.dir === "in" ? "Rs. " + grp(x.amount) + " loaded" : "Rs. " + grp(x.amount) + " paid to " + x.to.n,
      t1n:
        x.dir === "in"
          ? "रु. " + nd(grp(x.amount)) + " लोड भयो"
          : x.to.ne + " लाई रु. " + nd(grp(x.amount)) + " तिरियो",
      t: new Date(),
      u: 1,
    });
    if (top().s === "processing") {
      S.stack = [
        { s: "home", p: {}, key: ++K },
        { s: "result", p: { id: rec.id }, key: ++K },
      ];
      S.dir = "f";
      S.txn = null;
      S.f = {};
      render();
    }
  }
  async function setTxn(o) {
    if (o.person && o.to && o.to.m) {
      // is the receiver a registered Sajilo Wallet user? (checked in the database)
      const d = await api("/api/users/lookup?mobile=" + encodeURIComponent(o.to.m));
      o.verified = d.ok && d.found ? 1 : 0;
      if (o.verified) {
        o.to = Object.assign({}, o.to, { n: d.n, ne: d.ne });
        o.party = d.n;
      } else toast(t("srv_unverified"));
    }
    S.txn = o;
    go("review");
  }

  /* ---------- 27. ACTIONS: what each button does ---------- */
  /* actions */
  const A = {
    back: back,
    tab: (v) => {
      S.f = {};
      tab(v);
    },
    go: (v, el) => go(v, el.dataset.p ? JSON.parse(el.dataset.p) : {}),
    sv: (v) => {
      const s = SV[v];
      S.f = {};
      go(s[2][0], s[2][1] || {});
    },
    lang: (v) => {
      S.lang = v;
      try {
        localStorage.setItem("sajilo_lang", v);
      } catch (e) {}
      render();
    },
    start: (v) => {
      S.f = { reg: v === "reg", mobile: "" };
      go("login");
    },
    sheet: (v) => {
      S.sheet = { type: v };
      render();
    },
    closeSheet: (v, el, e) => {
      if (e && e.target.closest(".sheet") && el.dataset.ov) return;
      S.sheet = null;
      S.pb = "";
      S.pinErr = "";
      render();
    },
    loginGo: async () => {
      const m = (S.f.mobile || "").trim();
      S.err = {};
      if (!isMob(m)) S.err.mobile = t("e_mobile");
      if (S.f.reg && !S.f.agree) S.err.agree = t("e_agree");
      if (Object.keys(S.err).length) return render();
      const d = await api("/api/otp/send", { mobile: m, purpose: S.f.reg ? "reg" : "login" });
      if (!d.ok) {
        S.err = { mobile: srvMsg(d.error) };
        return render();
      }
      S.f.demoCode = d.demo_code;
      S.f.otp = "";
      go("otp");
    },
    resend: async () => {
      const d = await api("/api/otp/send", { mobile: S.f.mobile, purpose: S.f.forgot ? "forgot" : S.f.reg ? "reg" : "login" });
      if (d.ok) S.f.demoCode = d.demo_code;
      toast(d.ok ? t("sent_again") : srvMsg(d.error));
    },
    otpGo: async () => {
      const v = await api("/api/otp/verify", { mobile: S.f.mobile, code: S.f.otp || "" });
      if (!v.ok) {
        S.err = { otp: v.error === "network" ? srvMsg("network") : t("e_otp") };
        return render();
      }
      if (S.f.forgot) {
        S.f.resetting = true;
        S.f.pinStage = "set1";
        S.pb = "";
        S.pinErr = "";
        go("setpin");
        return;
      }
      if (S.f.reg) {
        const mob = S.f.mobile;
        S.bal = 0;
        S.txs = [];
        S.points = 0;
        S.linked = [];
        S.rwh = [];
        S.notifs = [
          { i: "gift", t1: "Welcome to Sajilo Wallet!", t1n: "सजिलो वालेटमा स्वागत छ!", t: new Date(), u: 1 },
        ];
        S.user = {
          n: "",
          ne: "",
          mobile: mob,
          email: "",
          prov: "Bagmati",
          addr: "",
          kyc: "unverified",
          wid: "SJW-" + mob.slice(0, 4) + "-" + mob.slice(-4),
          ref: "NEW" + mob.slice(-3),
        };
        S.f = { pinStage: "set1", reg: true };
        S.pb = "";
        S.pinErr = "";
        go("setpin");
        return;
      }
      // existing user: the server checks the PIN on the lock screen
      S.user.mobile = S.f.mobile;
      S.user.n = v.name || "";
      S.user.ne = v.name_ne || v.name || "";
      S.f = {};
      S.pb = "";
      S.pinErr = "";
      S.stack = [{ s: "lock", p: {}, key: ++K }];
      render();
    },
    profGo: async () => {
      const n = (S.f.name || "").trim();
      if (n.length < 3) {
        S.err = { name: t("e_name") };
        return render();
      }
      const d = await api("/api/register", {
        mobile: S.user.mobile,
        pin: S.f.newPin,
        name: n,
        email: S.f.email || "",
        prov: S.f.prov || "Bagmati",
      });
      if (!d.ok) {
        S.err = { name: srvMsg(d.error) };
        return render();
      }
      applyState(d);
      S.user.n = n;
      S.user.ne = n;
      S.user.email = S.f.email || "";
      S.user.prov = S.f.prov || "Bagmati";
      S.user.ref = (n.split(" ")[0].toUpperCase() + "250").slice(0, 8);
      S.f = {};
      tab("home");
      toast(t("welcome_new"));
    },
    key: (v) => {
      const c = pinCtx();
      if (!c || Date.now() < S.pinLock || S.bioBusy) return;
      if (v === "del") S.pb = S.pb.slice(0, -1);
      else if (S.pb.length < 4) S.pb += v;
      S.pinErr = "";
      render();
      if (S.pb.length === 4) setTimeout(() => pinDone(c), 160);
    },
    bio: () => {
      const c = pinCtx();
      S.bioBusy = true;
      render();
      setTimeout(async () => {
        S.bioBusy = false;
        S.pb = "";
        if (c !== "pay" && c !== "lock") return render();
        // simulated fingerprint: the server accepts it only on a device where the PIN was used before
        const d = await api("/api/bio", { purpose: c === "pay" ? "pay" : "login" });
        if (!d.ok) {
          S.pinErr = d.error === "use_pin" ? t("srv_use_pin") : srvMsg(d.error);
          return render();
        }
        if (c === "pay") {
          S.sheet = null;
          startProcess();
        } else {
          applyState(d);
          tab("home");
          toast(t("welcome_back"));
        }
      }, 1000);
    },
    forgot: async () => {
      S.f = { forgot: true, mobile: S.user.mobile, otp: "" };
      const d = await api("/api/otp/send", { mobile: S.user.mobile, purpose: "forgot" });
      if (!d.ok) return toast(srvMsg(d.error));
      S.f.demoCode = d.demo_code;
      go("otp");
    },
    tbio: () => {
      S.bio = !S.bio;
      render();
    },
    hide: () => {
      S.hide = !S.hide;
      render();
    },
    simple: () => {
      S.simple = !S.simple;
      render();
      toast(S.simple ? t("simple_on") + " ✓" : t("simple_off"));
    },
    noSimple: () => {
      S.dismissSimple = true;
      render();
    },
    readAll: () => {
      S.notifs.forEach((n) => (n.u = 0));
      render();
    },
    fav: (v) => {
      const i = S.favs.indexOf(v);
      i >= 0 ? S.favs.splice(i, 1) : S.favs.push(v);
      render();
    },
    setf: (v, el) => {
      let x = el.dataset.x;
      if (v === "lbank") x = Number(x);
      S.f[v] = x;
      delete S.err[v];
      if (v === "rwt" || v === "hty") S.f[v] = x;
      render();
    },
    setAmt: (v) => {
      S.f.amt = v;
      render();
    },
    ak: (v) => {
      let a = S.f.amt ? String(S.f.amt) : "";
      if (v === "del") a = a.slice(0, -1);
      else if ((a + v).length <= 7) a = (a + v).replace(/^0+/, "");
      S.f.amt = a;
      render();
    },
    pickTo: (v) => {
      const c = lookup(v) || CONTACTS.find((c) => c.m === v);
      if (!c) return;
      S.f.to = c;
      S.f.amt = "";
      S.f.pp = "pp_personal";
      go("sendAmt");
    },
    invite: () =>
      copy(
        "Namaste! I use Sajilo Wallet to send money and pay bills easily. Join with my code " + S.user.ref,
        t("invited"),
      ),
    sendRev: () => {
      const c = S.f.to,
        a = amtv();
      setTxn({
        dir: "out",
        cat: "transfer",
        ic: "send",
        person: 1,
        to: c,
        party: c.n,
        sub: c.m,
        amount: a,
        fee: 0,
        verified: 1,
        steps: 1,
        remark: S.f.remark,
        rows: [
          [t("mobile"), phone(c.m)],
          [t("wid"), c.id],
          [t("purpose"), t(S.f.pp || "pp_personal")],
        ].concat(S.f.remark ? [[t("remarks").replace(/ \(.*\)/, ""), S.f.remark]] : []),
      });
    },
    confirm: () => {
      if (S.net === "offline") {
        S.sheet = { type: "offline" };
        return render();
      }
      S.pb = "";
      S.pinErr = "";
      S.sheet = { type: "pin" };
      render();
    },
    cancelTx: () => {
      S.txn = null;
      tab("home");
    },
    shareTx: (v) => {
      const x = S.txs.find((y) => y.id === v);
      copy(rcptText(x), t("shared"));
    },
    copyRc: (v) => {
      const x = S.txs.find((y) => y.id === v);
      copy(rcptText(x), t("copied"));
    },
    checkSt: (v) => {
      const x = S.txs.find((y) => y.id === v);
      if (S.net === "offline") {
        S.sheet = { type: "offline" };
        return render();
      }
      toast(t("stchecking"), "ok");
      setTimeout(async () => {
        const d = await api("/api/tx/" + encodeURIComponent(x.id) + "/check", {});
        if (!d.ok) return toast(srvMsg(d.error));
        applyState(d);
        toast(t("stnow"));
      }, 1400);
    },
    copyId: () => copy(S.user.wid),
    shareQr: () =>
      copy(
        "Pay me on Sajilo Wallet: " +
          S.user.wid +
          " (" +
          nm(S.user) +
          ")" +
          (S.f.qamt ? " · Rs. " + S.f.qamt : ""),
        t("copied"),
      ),
    reqGo: () => {
      S.err = {};
      if (!S.f.reqTo) S.err.reqTo = t("e_pick");
      const a = Number(S.f.reqAmt || 0);
      if (a < 10) S.err.reqAmt = t("e_min", money(10, false));
      if (Object.keys(S.err).length) return render();
      const c = CONTACTS.find((c) => c.m === S.f.reqTo);
      S.f = {};
      back();
      toast(t("req_done", esc(nm(c))));
    },
    flash: () => {
      S.f.flash = !S.f.flash;
      render();
    },
    scanM: (v) => {
      S.f.merch = MERCHANTS[Number(v)];
      S.f.amt = "";
      go("scanPay");
    },
    scanRev: () => {
      const m = S.f.merch;
      setTxn({
        dir: "out",
        cat: "payment",
        ic: "store",
        to: m,
        party: m.n,
        sub: m.mid + " · QR",
        amount: amtv(),
        fee: 0,
        verified: 1,
        remark: S.f.remark,
        rows: [
          [t("vmerchant"), m.loc],
          [t("mid"), m.mid],
        ],
      });
    },
    loadRev: () => {
      const a = Number(S.f.lamt || 0);
      if (a > 100000) {
        S.err = { lamt: t("e_limit", money(100000, false)) };
        return render();
      }
      const l = S.linked[S.f.lbank || 0];
      const b = bank(l.b);
      setTxn({
        dir: "in",
        cat: "load",
        ic: "wadd",
        to: { n: "Loaded from " + b.n, ne: b.ne + "बाट लोड" },
        party: b.n,
        sub: "A/C ••••" + l.acc,
        amount: a,
        fee: 0,
        rows: [
          [t("load_from"), nm(b)],
          [t("accno"), "••••" + l.acc],
        ],
      });
    },
    pickBank: (v, el) => {
      const p = JSON.parse(el.dataset.p);
      S.f = {};
      go(p.mode === "link" ? "linkBank" : "bankForm", { b: v });
    },
    linkGo: (v) => {
      const acc = (S.f.acc || "").trim();
      S.err = {};
      if (!/^\d{10,20}$/.test(acc)) S.err.acc = t("e_acc");
      if (!isMob(S.f.bmob || "")) S.err.bmob = t("e_mobile");
      if (Object.keys(S.err).length) return render();
      if (!S.f.bstage) {
        S.f.bstage = 1;
        return render();
      }
      if (S.f.botp !== "246810") {
        S.err.botp = t("e_otp");
        return render();
      }
      S.linked.push({ b: v, acc: acc.slice(-4) });
      S.f = {};
      back();
      back();
      toast(t("linked_ok", esc(nm(bank(v)))));
    },
    checkAcc: (v) => {
      const acc = (S.f.acc || "").trim();
      S.err = {};
      if (!/^\d{10,20}$/.test(acc)) {
        S.err.acc = t("e_acc");
        return render();
      }
      if (!(S.f.accname || "").trim()) {
        S.err.accname = t("e_accname");
        return render();
      }
      if (acc.startsWith("000")) {
        S.err.acc = t("acc_bad", esc(nm(bank(v))));
        return render();
      }
      S.f.accOk = 1;
      render();
    },
    bankRev: (v) => {
      const b = bank(v);
      const a = Number(S.f.bamt || 0);
      S.err = {};
      const acc = (S.f.acc || "").trim();
      if (!/^\d{10,20}$/.test(acc)) S.err.acc = t("e_acc");
      if (!(S.f.accname || "").trim()) S.err.accname = t("e_accname");
      if (a < 10) S.err.bamt = t("e_min", money(10, false));
      else if (a > 100000) S.err.bamt = t("e_limit", money(100000, false));
      if (Object.keys(S.err).length) return render();
      if (acc.startsWith("000")) {
        S.err.acc = t("acc_bad", esc(nm(bank(v))));
        return render();
      }
      const nmv = S.f.accname.trim();
      const fee = a > 50000 ? 15 : 10;
      setTxn({
        dir: "out",
        cat: "bank",
        ic: "bank",
        person: 1,
        to: { n: nmv + " · " + b.n, ne: nmv + " · " + b.ne },
        party: nmv,
        sub: "A/C ••••" + acc.slice(-4),
        amount: a,
        fee: fee,
        verified: 1,
        steps: 1,
        remark: S.f.remark,
        rows: [
          [t("accname"), nmv],
          [t("bankl"), nm(b)],
          [t("accno"), acc],
          [t("purpose"), t(S.f.bpp || "pp_personal")],
        ],
      });
    },
    myNum: () => {
      S.f.rmob = S.user.mobile;
      S.f.rop = null;
      render();
    },
    rTab: (v) => {
      S.f.rtab = v;
      S.f.rpk = null;
      render();
    },
    rAmt: (v) => {
      S.f.ramt = v;
      S.f.rpk = null;
      delete S.err.ramt;
      render();
    },
    rPk: (v) => {
      S.f.rpk = v;
      delete S.err.ramt;
      render();
    },
    rcRev: () => {
      const m = (S.f.rmob || "").replace(/\D/g, "");
      S.err = {};
      if (!isMob(m)) {
        S.err.rmob = t("e_mobile");
        return render();
      }
      const op = operator(m);
      if (op === "other") {
        S.err.rmob = t("unsupported");
        return render();
      }
      let a, label;
      if (S.f.rpk) {
        const tb = S.f.rpk.replace(/\d+$/, ""),
          i = Number(S.f.rpk.replace(/\D/g, ""));
        const pk = PKG[op][tb][i];
        a = pk[1];
        label = pk[0].split(" · ")[0];
      } else {
        a = Number(S.f.ramt || 0);
        label = null;
        if (a < 10 || a > 5000) {
          S.err.ramt = t(a < 10 ? "e_min" : "e_limit", money(a < 10 ? 10 : 5000, false));
          return render();
        }
      }
      const on = op === "ntc" ? "NTC" : "Ncell";
      setTxn({
        dir: "out",
        cat: "recharge",
        ic: "phone",
        to: { n: on + (label ? " " + label : " top-up"), ne: on + (label ? " " + label : " टपअप") },
        party: OPN[op],
        sub: m,
        amount: a,
        fee: 0,
        rows: [
          [t("mobile"), phone(m)],
          [t("operator"), OPN[op]],
        ],
      });
    },
    billCheck: (v, el) => {
      const p = JSON.parse(el.dataset.p);
      const B = BILL[p.cat];
      S.err = {};
      B.f.forEach((k) => {
        const d = FLD[k];
        const val = (S.f[k] || "").trim();
        if (d.sel) {
          if (!S.f[k]) S.f[k] = d.sel[0];
          return;
        }
        if (val.length < d.min || (d.num && /\D/.test(val))) S.err[k] = t("e_fld");
      });
      if (Object.keys(S.err).length) return render();
      if (S.net === "offline") {
        S.sheet = { type: "offline" };
        return render();
      }
      S.f.billLoading = 1;
      render();
      setTimeout(
        () => {
          const key = B.f.map((k) => S.f[k]).join("|");
          let amt;
          if (B.plans) {
            const pl = B.plans.find((x) => x[0] === S.f.plan) || B.plans[0];
            S.f.plan = pl[0];
            amt = pl[1];
          } else amt = B.r[0] + (hash(key) % (B.r[1] - B.r[0]));
          const n = new Date();
          const pm = new Date(n.getFullYear(), n.getMonth() - 1, 1);
          S.f.bill = {
            amount: amt + (B.plans ? 0 : (hash(key) % 100) / 100),
            period: B.plans
              ? S.f.plan
              : (S.lang === "ne" ? MON_N : MON_E)[pm.getMonth()] + " " + nd(pm.getFullYear()),
            due: new Date(Date.now() + 6 * 864e5),
          };
          S.f.billLoading = 0;
          if (top().s === "billForm") render();
        },
        S.net === "slow" ? 2200 : 800,
      );
    },
    billRev: (v, el) => {
      const p = JSON.parse(el.dataset.p);
      const B = BILL[p.cat];
      const pr = B.prov.find((x) => x[0] === p.prov);
      const bl = S.f.bill;
      const rows = B.f.map((k) => [t("f_" + k), S.f[k]]);
      rows.push([t("period"), bl.period]);
      setTxn({
        dir: "out",
        cat: "bill",
        ic: B.ic,
        to: { n: pr[1], ne: pr[2] },
        party: pr[1],
        sub: B.f.map((k) => S.f[k]).join(" · "),
        amount: bl.amount,
        fee: 0,
        verified: 1,
        rows: rows,
      });
    },
    seat: (v) => {
      S.f.seats = Math.max(1, Math.min(6, (S.f.seats || 1) + Number(v)));
      render();
    },
    busPick: (v) => {
      const o = OPS[Number(v)];
      const fr = S.f.bfrom || "Kathmandu",
        to = S.f.bto || "Pokhara",
        seats = S.f.seats || 1;
      const disc =
        S.offers.o4 && [1, 2, 3, 4, 0].includes(new Date().getDay())
          ? Math.min(150, Math.round(o.p * seats * 0.1))
          : 0;
      const rows = [
        [t("fromc") + " → " + t("toc"), fr + " → " + to],
        [t("date"), t(S.f.bdate || "tomorrow") + " · " + o.dep],
        [t("seats"), nd(seats) + " × " + money(o.p, false)],
      ];
      if (disc) rows.push([t("o4"), "− " + money(disc, false)]);
      setTxn({
        dir: "out",
        cat: "travel",
        ic: "bus",
        to: { n: o.n, ne: o.ne },
        party: o.n,
        sub: fr + " → " + to,
        amount: o.p * seats - disc,
        fee: 0,
        verified: 1,
        rows: rows,
      });
    },
    clearF: () => {
      ["hty", "hst", "hdt", "hq"].forEach((k) => delete S.f[k]);
      render();
    },
    redeem: () => {
      if (S.points < 500) return;
      S.points -= 500;
      S.bal += 50;
      S.rwh.unshift({ d: "Redeemed for Rs. 50", dn: "रु. ५० मा साटियो", p: -500, t: new Date() });
      S.txs.unshift({
        id: tid(),
        t: new Date(),
        status: "success",
        fee: 0,
        dir: "in",
        cat: "cashback",
        n: "Points redeemed",
        ne: "अंक साटियो",
        sub: "500 points",
        amount: 50,
        party: "Sajilo Rewards",
      });
      toast(t("redeemed", money(50, false)));
    },
    actOffer: (v) => {
      S.offers[v] = true;
      toast(t("offer_on"));
    },
    copyRef: () =>
      copy(
        "Join Sajilo Wallet with my code " + S.user.ref + " and we both get Rs. 100 after KYC.",
        t("copied"),
      ),
    savePersonal: () => {
      const n = (S.f.pname || "").trim();
      if (n.length < 3) {
        S.err = { pname: t("e_name") };
        return render();
      }
      if (n !== S.user.n) {
        S.user.n = n;
        S.user.ne = n;
      }
      S.user.email = S.f.pemail || "";
      S.user.addr = S.f.paddr || "";
      S.user.prov = S.f.pprov || S.user.prov;
      back();
      toast(t("savedok"));
    },
    unlink: (v) => {
      S.linked.splice(Number(v), 1);
      toast(t("unlinked"));
    },
    nsetT: (v) => {
      S.nset[v] = !S.nset[v];
      render();
    },
    privT: (v) => {
      S.priv[v] = !S.priv[v];
      render();
    },
    kycGo: () => {
      S.err = {};
      if (!(S.f.docno || "").trim() || S.f.docno.trim().length < 5) S.err.docno = t("e_fld");
      if (!S.kycDoc) S.err.kycimg = t("e_photo");
      if (Object.keys(S.err).length) return render();
      S.user.kyc = "review";
      S.f = {};
      back();
      toast(t("kyc_sent"));
    },
    chPin: () => {
      S.f.cst = 0;
      S.pb = "";
      S.pinErr = "";
      go("changePin");
    },
    askFreeze: () => {
      S.sheet = { type: "freeze" };
      render();
    },
    doFreeze: () => {
      S.frozen = true;
      S.sheet = null;
      toast(t("frozen_ok"));
    },
    unfreeze: () => {
      S.frozen = false;
      toast(t("unfrozen_ok"));
    },
    rmDev: (v) => {
      S.devices.splice(Number(v), 1);
      toast(t("removed"));
    },
    lockApp: () => {
      api("/api/lock", {});
      S.pb = "";
      S.pinErr = "";
      S.stack = [{ s: "lock", p: {}, key: ++K }];
      render();
    },
    callback: () => toast(t("cb_ok", phone(S.user.mobile))),
    quick: (v) => {
      S.chat.push({ me: 1, k: v });
      botReply(v);
    },
    repGo: () => {
      const ty = S.f.rty || top().p.type;
      if (!ty) {
        S.err = { rty: t("e_type") };
        return render();
      }
      const tk = "CMP-" + Math.floor(100000 + Math.random() * 900000);
      S.f = {};
      back();
      toast(t("rep_ok", tk));
    },
    setNet: (v) => {
      S.net = v;
      render();
    },
    expire: () => {
      api("/api/lock", {});
      S.sheet = null;
      S.pb = "";
      S.pinErr = "";
      S.stack = [{ s: "lock", p: { expired: 1 }, key: ++K }];
      render();
    },
    resetDemo: async () => {
      const d = await api("/api/demo/reset", {});
      if (!d.ok) return toast(srvMsg(d.error));
      applyState(d);
      toast(t("srv_reset"));
    },
    none: () => {},
  };
  function botReply(k) {
    S.typing = true;
    render();
    setTimeout(() => {
      S.typing = false;
      const map = { cq1: "cb1", cq2: "cb2", cq3: "cb3" };
      const r = map[k] || "cb3";
      S.chat.push({
        me: 0,
        k: r,
        a: r === "cb3" ? ["TCK-" + Math.floor(10000 + Math.random() * 90000)] : [],
      });
      if (top().s === "chat") render();
    }, 1100);
  }
  function botFor(txt) {
    const s = txt.toLowerCase();
    if (/pend|अड्क|प्रक्रिया|stuck/.test(s)) return "cq1";
    if (/wrong|गलत|mistake/.test(s)) return "cq2";
    return "cq3";
  }

  /* ---------- 28. EVENT LISTENERS ---------- */
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-a]");
    if (!el || !app.contains(el)) return;
    const a = el.dataset.a;
    if (!a || el.disabled) return;
    if (el.dataset.ov && e.target.closest(".sheet")) return;
    const fn = A[a];
    if (fn) {
      e.preventDefault();
      fn(el.dataset.v, el, e);
    }
  });
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!app.contains(el)) return;
    if (el.dataset.f) {
      S.f[el.dataset.f] = el.value;
      if (S.err[el.dataset.f]) {
        delete S.err[el.dataset.f];
      }
      if (el.dataset.f === "rmob") S.f.rop = null;
      if (el.dataset.f === "acc" || el.dataset.f === "accname") S.f.accOk = 0;
      if (el.dataset.f === "ramt") S.f.rpk = null;
      if (el.dataset.live) render();
    }
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (!app.contains(el)) return;
    if (el.dataset.chk) {
      S.f[el.dataset.chk] = el.checked;
      delete S.err[el.dataset.chk];
      render();
      return;
    }
    if (el.tagName === "SELECT" && el.dataset.f) {
      S.f[el.dataset.f] = el.value;
      if (top().s === "billForm") {
        S.f.bill = null;
      }
      render();
      return;
    }
    if (el.dataset.file) {
      const f = el.files && el.files[0];
      if (!f) return;
      if (el.dataset.file === "qr") {
        toast(t("readimg"));
        S.f.merch = MERCHANTS[0];
        S.f.amt = "";
        setTimeout(() => go("scanPay"), 400);
      } else {
        S.kycDoc = f.name.slice(0, 28);
        delete S.err.kycimg;
        render();
      }
    }
  });
  document.addEventListener("submit", (e) => {
    const fm = e.target;
    if (!app.contains(fm)) return;
    e.preventDefault();
    if (fm.dataset.form === "chat") {
      const v = (S.f.cmsg || "").trim();
      if (!v) return;
      S.chat.push({ me: 1, txt: v });
      S.f.cmsg = "";
      botReply(botFor(v));
    }
  });
  document.addEventListener("keydown", (e) => {
    if (!app.contains(document.activeElement) && document.activeElement !== document.body) return;
    const c = pinCtx();
    if (!c) return;
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (/^\d$/.test(e.key)) A.key(e.key);
    else if (e.key === "Backspace") A.key("del");
  });
  // prefill forms when entering screens
  const _go = go;
  go = function (s, p) {
    _go(s, p);
    if (s === "recharge" && !S.f.rmob) {
      S.f.rmob = S.user.mobile;
      render();
    }
    if (s === "personal") {
      Object.assign(S.f, { pname: S.user.n, pemail: S.user.email, paddr: S.user.addr, pprov: S.user.prov });
      render();
    }
  };

  /* ---------- 29. START THE APP ---------- */
  S.user.wid = "SJW-9841-2345";
  S.user.ref = "SITA250";
  render();
  const started = Date.now();
  api("/api/me").then((d) => {
    setTimeout(() => {
      if (top().s !== "splash") return;
      if (d.ok && (d.logged_in || d.locked)) {
        // known user on this device: ask for the PIN before showing the wallet
        applyState({ user: d.user });
        S.stack = [{ s: "lock", p: {}, key: ++K }];
        render();
      } else replace("welcome");
    }, Math.max(0, 1700 - (Date.now() - started)));
  });
})();
