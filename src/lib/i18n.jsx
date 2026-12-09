import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

/**
 * Regional languages (NFR-13). Strings are keyed by their English text, so untranslated text
 * simply falls back to English. Add a language by adding a dictionary below.
 * Cricket terms players use every day (run-up, yorker, nets) deliberately stay in English.
 */

const LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'hi', label: 'हिन्दी', short: 'हि' },
  { code: 'bn', label: 'বাংলা', short: 'বা' },
]

const HI = {
  // navigation
  'My Game': 'मेरा खेल',
  'My Child': 'मेरा बच्चा',
  'My Children': 'मेरे बच्चे',
  Schedule: 'शेड्यूल',
  Leaderboard: 'लीडरबोर्ड',
  Inbox: 'इनबॉक्स',
  Today: 'आज',
  Sessions: 'सत्र',
  Players: 'खिलाड़ी',
  Rankings: 'रैंकिंग',
  Reports: 'रिपोर्ट',
  Dashboard: 'डैशबोर्ड',
  Manage: 'प्रबंधन',
  Settings: 'सेटिंग्स',
  'Audit Log': 'ऑडिट लॉग',
  'Sign out': 'साइन आउट',
  Language: 'भाषा',
  'Cricket Academy': 'क्रिकेट अकादमी',

  // greetings
  'Good morning': 'सुप्रभात',
  'Good afternoon': 'नमस्ते',
  'Good evening': 'शुभ संध्या',

  // login
  'Sign in': 'साइन इन करें',
  Email: 'ईमेल',
  'Signing in…': 'साइन इन हो रहा है…',
  'Take guard': 'गार्ड लें',

  // player profile
  'Overall score': 'कुल स्कोर',
  Batting: 'बल्लेबाज़ी',
  Bowling: 'गेंदबाज़ी',
  Fielding: 'क्षेत्ररक्षण',
  Discipline: 'अनुशासन',
  Attendance: 'उपस्थिति',
  'Progress trend': 'प्रगति का रुझान',
  Progress: 'प्रगति',
  'Strengths & focus areas': 'मज़बूती और सुधार के क्षेत्र',
  'Skill breakdown': 'कौशल विश्लेषण',
  'Coach feedback': 'कोच की प्रतिक्रिया',
  'My drills': 'मेरी ड्रिल',
  Drills: 'ड्रिल',
  'Video timeline': 'वीडियो टाइमलाइन',
  Badges: 'बैज',
  'Report cards': 'रिपोर्ट कार्ड',
  Compare: 'तुलना करें',
  'Coach notes': 'कोच के नोट्स',
  'No practice videos yet': 'अभी तक कोई अभ्यास वीडियो नहीं',
  'Your coach will add clips from practice.': 'आपके कोच अभ्यास की क्लिप जोड़ेंगे।',

  // parent home
  'Face check-in': 'फ़ेस चेक-इन',
  Leave: 'छुट्टी',
  'Request leave': 'छुट्टी का अनुरोध',
  'Parental consent needed': 'अभिभावक की सहमति आवश्यक है',
  'I consent': 'मैं सहमत हूँ',

  // common
  Save: 'सहेजें',
  Cancel: 'रद्द करें',
  Loading: 'लोड हो रहा है',
  Retry: 'फिर से कोशिश करें',

  // offline
  'You’re offline': 'आप ऑफ़लाइन हैं',
  'Changes are saved on this device and will sync automatically.': 'बदलाव इस डिवाइस पर सहेजे गए हैं और अपने-आप सिंक हो जाएँगे।',
  '{n} change(s) waiting to sync': '{n} बदलाव सिंक होने बाकी हैं',
  'Sync now': 'अभी सिंक करें',
  'Syncing…': 'सिंक हो रहा है…',
  'Showing saved data from {time}': '{time} का सहेजा गया डेटा दिखाया जा रहा है',

  // kiosk
  'Self check-in': 'सेल्फ़ चेक-इन',
  'Check in': 'चेक-इन',
  'Check out': 'चेक-आउट',
  'Look at the camera': 'कैमरे की ओर देखें',
  'Step up to the camera': 'कैमरे के सामने आएँ',
  'Welcome, {name}!': 'स्वागत है, {name}!',
  'Well played, {name}!': 'शाबाश, {name}!',
  'You’re in for {batch}': 'आप {batch} के लिए दर्ज हो गए',
  'You’re in for {batch} (late)': 'आप {batch} के लिए दर्ज हो गए (देर से)',
  'Already checked in': 'पहले से चेक-इन है',
  'Practice time: {time}': 'अभ्यास का समय: {time}',
  'Please check in with your coach': 'कृपया अपने कोच से चेक-इन करवाएँ',
  'Not recognised': 'पहचान नहीं हुई',
  'Look straight at the camera and hold still.': 'सीधे कैमरे की ओर देखें और स्थिर रहें।',
  'No session is open right now.': 'अभी कोई सत्र खुला नहीं है।',
  'Your batch has no session open right now.': 'आपके बैच का अभी कोई सत्र खुला नहीं है।',
  'Today’s sessions': 'आज के सत्र',
  'Open now': 'अभी खुला',
  'Pair this kiosk': 'इस कियोस्क को जोड़ें',
  'Pairing code': 'पेयरिंग कोड',
  'Pair kiosk': 'कियोस्क जोड़ें',
  'Faces are analysed on this tablet. No photos are stored.': 'चेहरे इसी टैबलेट पर जाँचे जाते हैं। कोई फ़ोटो सेव नहीं होती।',
  'Checked out already': 'पहले ही चेक-आउट हो चुका है',
  'You just checked in. Check out after practice.': 'आपने अभी चेक-इन किया है। अभ्यास के बाद चेक-आउट करें।',
  'You haven’t checked in today.': 'आपने आज चेक-इन नहीं किया है।',

  // Completion phase: sign-in, messages, account
  Messages: 'संदेश',
  Review: 'समीक्षा',
  'Account & security': 'खाता और सुरक्षा',
  'Mobile code': 'मोबाइल कोड',
  'Mobile number': 'मोबाइल नंबर',
  'Send code': 'कोड भेजें',
  'Sending…': 'भेजा जा रहा है…',
  'Resend code': 'कोड फिर भेजें',
  'Change number': 'नंबर बदलें',
  '6-digit code': '6 अंकों का कोड',
  'We send a 6-digit code by SMS. Standard SMS rates may apply.': 'हम SMS से 6 अंकों का कोड भेजते हैं। सामान्य SMS शुल्क लग सकता है।',
  'Demo mode (no SMS gateway yet): your code is': 'डेमो मोड (अभी SMS गेटवे नहीं है): आपका कोड है',
  'Two-step sign-in': 'दो-चरण साइन इन',
  'One more step': 'बस एक कदम और',
  'Open your authenticator app and enter the 6-digit code for Cover Drive.': 'अपना ऑथेंटिकेटर ऐप खोलें और Cover Drive का 6 अंकों का कोड डालें।',
  Verify: 'जाँचें',
  'Checking…': 'जाँच हो रही है…',
  Back: 'वापस',
  'Use a recovery code': 'रिकवरी कोड का उपयोग करें',
  'Use authenticator app': 'ऑथेंटिकेटर ऐप का उपयोग करें',
  'New message': 'नया संदेश',
  'Write a message…': 'संदेश लिखें…',
  Send: 'भेजें',
  Subject: 'विषय',
  Message: 'संदेश',
  About: 'के बारे में',
  To: 'प्रति',
  Open: 'खुले',
  Closed: 'बंद',
  All: 'सभी',
  Reopen: 'फिर खोलें',
  'No conversations': 'कोई बातचीत नहीं',
  'Pick a conversation': 'कोई बातचीत चुनें',
  'Waiting for review': 'समीक्षा की प्रतीक्षा में',
  'Message sent': 'संदेश भेजा गया',
  'Ask your child’s coach a question with New message.': '“नया संदेश” से अपने बच्चे के कोच से सवाल पूछें।',
  'Messages are kept on record and may be reviewed by the academy.': 'संदेश रिकॉर्ड में रखे जाते हैं और अकादमी इनकी समीक्षा कर सकती है।',
  'This conversation is closed. Reopen it to reply.': 'यह बातचीत बंद है। जवाब देने के लिए इसे फिर खोलें।',
  'Sent for review: an admin checks messages with contact details first': 'समीक्षा के लिए भेजा गया: संपर्क विवरण वाले संदेश पहले एडमिन जाँचते हैं',
  'Parents ↔ coaches': 'अभिभावक ↔ कोच',
  You: 'आप',
  'Current password': 'वर्तमान पासवर्ड',
  'New password': 'नया पासवर्ड',
  'Repeat new password': 'नया पासवर्ड दोबारा',
  'Change password': 'पासवर्ड बदलें',
  'Password changed': 'पासवर्ड बदल गया',
  Account: 'खाता',
  Close: 'बंद करें',
  Password: 'पासवर्ड',
  'Show password': 'पासवर्ड दिखाएँ',
  'Hide password': 'पासवर्ड छिपाएँ',
  'or': 'या',
  'Continue with Apple': 'Apple से जारी रखें',
  'Connect Apple': 'Apple जोड़ें',
  'Connected accounts': 'जुड़े हुए खाते',
  'Google connected': 'Google जुड़ गया',
  'Apple connected': 'Apple जुड़ गया',
  'Disconnected': 'हटा दिया गया',
  'Disconnect': 'हटाएँ',
  'Not connected': 'नहीं जुड़ा',
  'Connected': 'जुड़ा हुआ',
  'last used': 'पिछला उपयोग',
  'Sign-in with Apple did not finish. Try again.': 'Apple से साइन-इन पूरा नहीं हुआ। फिर से कोशिश करें।',
  'Sign in with Google or Apple instead of a password. Google and Apple accounts using your academy email connect on first use; connect others here.': 'पासवर्ड की जगह Google या Apple से साइन इन करें। आपके अकादमी ईमेल वाले खाते पहली बार में अपने-आप जुड़ जाते हैं; बाकी यहाँ जोड़ें।',
  Dictate: 'बोलकर लिखें',
  'Stop dictation': 'बोलना बंद करें',
  'Head Coach': 'मुख्य कोच',
}

const BN = {
  // navigation
  'My Game': 'আমার খেলা',
  'My Child': 'আমার সন্তান',
  'My Children': 'আমার সন্তানেরা',
  Schedule: 'সময়সূচি',
  Leaderboard: 'লিডারবোর্ড',
  Inbox: 'ইনবক্স',
  Today: 'আজ',
  Sessions: 'সেশন',
  Players: 'খেলোয়াড়',
  Rankings: 'র‍্যাঙ্কিং',
  Reports: 'রিপোর্ট',
  Dashboard: 'ড্যাশবোর্ড',
  Manage: 'পরিচালনা',
  Settings: 'সেটিংস',
  'Audit Log': 'অডিট লগ',
  'Sign out': 'সাইন আউট',
  Language: 'ভাষা',
  'Cricket Academy': 'ক্রিকেট অ্যাকাডেমি',

  // greetings
  'Good morning': 'সুপ্রভাত',
  'Good afternoon': 'নমস্কার',
  'Good evening': 'শুভ সন্ধ্যা',

  // login
  'Sign in': 'সাইন ইন করুন',
  Email: 'ইমেল',
  'Signing in…': 'সাইন ইন হচ্ছে…',
  'Take guard': 'গার্ড নিন',

  // player profile
  'Overall score': 'সামগ্রিক স্কোর',
  Batting: 'ব্যাটিং',
  Bowling: 'বোলিং',
  Fielding: 'ফিল্ডিং',
  Discipline: 'শৃঙ্খলা',
  Attendance: 'উপস্থিতি',
  'Progress trend': 'অগ্রগতির ধারা',
  Progress: 'অগ্রগতি',
  'Strengths & focus areas': 'শক্তি ও উন্নতির জায়গা',
  'Skill breakdown': 'দক্ষতার বিশ্লেষণ',
  'Coach feedback': 'কোচের মতামত',
  'My drills': 'আমার ড্রিল',
  Drills: 'ড্রিল',
  'Video timeline': 'ভিডিও টাইমলাইন',
  Badges: 'ব্যাজ',
  'Report cards': 'রিপোর্ট কার্ড',
  Compare: 'তুলনা করুন',
  'Coach notes': 'কোচের নোট',
  'No practice videos yet': 'এখনও কোনো অনুশীলনের ভিডিও নেই',
  'Your coach will add clips from practice.': 'আপনার কোচ অনুশীলনের ক্লিপ যোগ করবেন।',

  // parent home
  'Face check-in': 'ফেস চেক-ইন',
  Leave: 'ছুটি',
  'Request leave': 'ছুটির অনুরোধ',
  'Parental consent needed': 'অভিভাবকের সম্মতি প্রয়োজন',
  'I consent': 'আমি সম্মতি দিচ্ছি',

  // common
  Save: 'সংরক্ষণ করুন',
  Cancel: 'বাতিল করুন',
  Loading: 'লোড হচ্ছে',
  Retry: 'আবার চেষ্টা করুন',

  // offline
  'You’re offline': 'আপনি অফলাইনে আছেন',
  'Changes are saved on this device and will sync automatically.': 'পরিবর্তনগুলি এই ডিভাইসে সংরক্ষিত আছে এবং নিজে থেকেই সিঙ্ক হবে।',
  '{n} change(s) waiting to sync': '{n}টি পরিবর্তন সিঙ্ক হওয়ার অপেক্ষায়',
  'Sync now': 'এখনই সিঙ্ক করুন',
  'Syncing…': 'সিঙ্ক হচ্ছে…',
  'Showing saved data from {time}': '{time}-এর সংরক্ষিত তথ্য দেখানো হচ্ছে',

  // kiosk
  'Self check-in': 'সেলফ চেক-ইন',
  'Check in': 'চেক-ইন',
  'Check out': 'চেক-আউট',
  'Look at the camera': 'ক্যামেরার দিকে তাকান',
  'Step up to the camera': 'ক্যামেরার সামনে আসুন',
  'Welcome, {name}!': 'স্বাগতম, {name}!',
  'Well played, {name}!': 'দারুণ খেলেছ, {name}!',
  'You’re in for {batch}': '{batch}-এর জন্য আপনার হাজিরা হয়েছে',
  'You’re in for {batch} (late)': '{batch}-এর জন্য আপনার হাজিরা হয়েছে (দেরিতে)',
  'Already checked in': 'আগেই চেক-ইন হয়েছে',
  'Practice time: {time}': 'অনুশীলনের সময়: {time}',
  'Please check in with your coach': 'অনুগ্রহ করে আপনার কোচের কাছে চেক-ইন করুন',
  'Not recognised': 'চেনা যায়নি',
  'Look straight at the camera and hold still.': 'সোজা ক্যামেরার দিকে তাকান এবং স্থির থাকুন।',
  'No session is open right now.': 'এই মুহূর্তে কোনো সেশন খোলা নেই।',
  'Your batch has no session open right now.': 'এই মুহূর্তে আপনার ব্যাচের কোনো সেশন খোলা নেই।',
  'Today’s sessions': 'আজকের সেশন',
  'Open now': 'এখন খোলা',
  'Pair this kiosk': 'এই কিয়স্কটি যুক্ত করুন',
  'Pairing code': 'পেয়ারিং কোড',
  'Pair kiosk': 'কিয়স্ক যুক্ত করুন',
  'Faces are analysed on this tablet. No photos are stored.': 'মুখ এই ট্যাবলেটেই যাচাই করা হয়। কোনো ছবি সংরক্ষণ করা হয় না।',
  'Checked out already': 'আগেই চেক-আউট হয়েছে',
  'You just checked in. Check out after practice.': 'আপনি এইমাত্র চেক-ইন করেছেন। অনুশীলনের পরে চেক-আউট করুন।',
  'You haven’t checked in today.': 'আপনি আজ চেক-ইন করেননি।',

  // sign-in, messages, account
  Messages: 'বার্তা',
  Review: 'পর্যালোচনা',
  'Account & security': 'অ্যাকাউন্ট ও নিরাপত্তা',
  'Mobile code': 'মোবাইল কোড',
  'Mobile number': 'মোবাইল নম্বর',
  'Send code': 'কোড পাঠান',
  'Sending…': 'পাঠানো হচ্ছে…',
  'Resend code': 'আবার কোড পাঠান',
  'Change number': 'নম্বর বদলান',
  '6-digit code': '৬ সংখ্যার কোড',
  'We send a 6-digit code by SMS. Standard SMS rates may apply.': 'আমরা SMS-এ ৬ সংখ্যার কোড পাঠাই। সাধারণ SMS চার্জ প্রযোজ্য হতে পারে।',
  'Demo mode (no SMS gateway yet): your code is': 'ডেমো মোড (এখনও SMS গেটওয়ে নেই): আপনার কোড হল',
  'Two-step sign-in': 'দুই-ধাপের সাইন ইন',
  'One more step': 'আর একটি ধাপ',
  'Open your authenticator app and enter the 6-digit code for Cover Drive.': 'আপনার অথেন্টিকেটর অ্যাপ খুলে Cover Drive-এর ৬ সংখ্যার কোড দিন।',
  Verify: 'যাচাই করুন',
  'Checking…': 'যাচাই হচ্ছে…',
  Back: 'ফিরে যান',
  'Use a recovery code': 'রিকভারি কোড ব্যবহার করুন',
  'Use authenticator app': 'অথেন্টিকেটর অ্যাপ ব্যবহার করুন',
  'New message': 'নতুন বার্তা',
  'Write a message…': 'বার্তা লিখুন…',
  Send: 'পাঠান',
  Subject: 'বিষয়',
  Message: 'বার্তা',
  About: 'সম্পর্কে',
  To: 'প্রাপক',
  Open: 'খোলা',
  Closed: 'বন্ধ',
  All: 'সব',
  Reopen: 'আবার খুলুন',
  'No conversations': 'কোনো কথোপকথন নেই',
  'Pick a conversation': 'একটি কথোপকথন বেছে নিন',
  'Waiting for review': 'পর্যালোচনার অপেক্ষায়',
  'Message sent': 'বার্তা পাঠানো হয়েছে',
  'Ask your child’s coach a question with New message.': '“নতুন বার্তা” দিয়ে আপনার সন্তানের কোচকে প্রশ্ন করুন।',
  'Messages are kept on record and may be reviewed by the academy.': 'বার্তাগুলি রেকর্ডে রাখা হয় এবং অ্যাকাডেমি সেগুলি পর্যালোচনা করতে পারে।',
  'This conversation is closed. Reopen it to reply.': 'এই কথোপকথনটি বন্ধ। উত্তর দিতে এটি আবার খুলুন।',
  'Sent for review: an admin checks messages with contact details first': 'পর্যালোচনার জন্য পাঠানো হয়েছে: যোগাযোগের তথ্যসহ বার্তা আগে অ্যাডমিন দেখেন',
  'Parents ↔ coaches': 'অভিভাবক ↔ কোচ',
  You: 'আপনি',
  'Current password': 'বর্তমান পাসওয়ার্ড',
  'New password': 'নতুন পাসওয়ার্ড',
  'Repeat new password': 'নতুন পাসওয়ার্ড আবার দিন',
  'Change password': 'পাসওয়ার্ড বদলান',
  'Password changed': 'পাসওয়ার্ড বদলানো হয়েছে',
  Account: 'অ্যাকাউন্ট',
  Close: 'বন্ধ করুন',
  Password: 'পাসওয়ার্ড',
  'Show password': 'পাসওয়ার্ড দেখান',
  'Hide password': 'পাসওয়ার্ড লুকান',
  or: 'অথবা',
  'Continue with Apple': 'Apple দিয়ে চালিয়ে যান',
  'Connect Apple': 'Apple যুক্ত করুন',
  'Connected accounts': 'যুক্ত অ্যাকাউন্ট',
  'Google connected': 'Google যুক্ত হয়েছে',
  'Apple connected': 'Apple যুক্ত হয়েছে',
  Disconnected: 'সরানো হয়েছে',
  Disconnect: 'সরান',
  'Not connected': 'যুক্ত নয়',
  Connected: 'যুক্ত',
  'last used': 'শেষ ব্যবহার',
  'Sign-in with Apple did not finish. Try again.': 'Apple দিয়ে সাইন ইন শেষ হয়নি। আবার চেষ্টা করুন।',
  'Sign in with Google or Apple instead of a password. Google and Apple accounts using your academy email connect on first use; connect others here.':
    'পাসওয়ার্ডের বদলে Google বা Apple দিয়ে সাইন ইন করুন। আপনার অ্যাকাডেমির ইমেল ব্যবহার করা অ্যাকাউন্ট প্রথমবারেই যুক্ত হয়ে যায়; অন্যগুলি এখানে যুক্ত করুন।',
  Dictate: 'বলে লিখুন',
  'Stop dictation': 'বলা বন্ধ করুন',
  'Head Coach': 'প্রধান কোচ',
}

const DICTS = { hi: HI, bn: BN }

/** Speech-recognition locale for voice comments (FR-D11). */
// eslint-disable-next-line react/only-export-components
export const SPEECH_LANG = { en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN' }

const I18nContext = createContext({ lang: 'en', setLang: () => {}, t: (k) => k })

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') : s)

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem('cd_lang') || 'en')
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const setLang = useCallback((code) => {
    localStorage.setItem('cd_lang', code)
    setLangState(code)
  }, [])
  const t = useCallback((key, vars) => fill(DICTS[lang]?.[key] ?? key, vars), [lang])
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export const useT = () => useContext(I18nContext)

export function LanguageSwitch({ compact }) {
  const { lang, setLang, t } = useT()
  return (
    <div className="seg lang-switch" role="radiogroup" aria-label={t('Language')}>
      {LANGUAGES.map((l) => (
        <button key={l.code} role="radio" aria-checked={lang === l.code} className={lang === l.code ? 'on' : ''} onClick={() => setLang(l.code)} lang={l.code}>
          {compact ? l.short : l.label}
        </button>
      ))}
    </div>
  )
}
