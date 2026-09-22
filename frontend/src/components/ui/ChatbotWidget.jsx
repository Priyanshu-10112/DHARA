/**
 * Bilingual Help Chatbot — floating widget (v4 Part A #6)
 * Hindi + English keyword answers about the acquisition process.
 * Guides users to Track Status / GIS Map / Notifications. Not a
 * legal-advice engine — shows official/public guidance.
 */
import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BRANDING, APP_NAME } from '../../config/env';
import { useLanguage } from '../i18n/LanguageProvider';
import { IconX, IconLayers, IconRupee, IconScale, IconSearch, IconSend, IconMessageBubble } from './Icons';

// ── Knowledge base: each intent matches on English/Hindi keywords ──
const KB = [
  {
    id: 'stage',
    keywords: ['stage', 'process', 'steps', 'how', 'चरण', 'प्रक्रिया', 'कैसे'],
    en: {
      title: 'How land acquisition works',
      body: 'The LARR Act 2013 follows 11 stages: project initiation → land identification → SIA & public hearing → statutory notifications (s.11) → objections & hearing (s.15) → declaration (s.19) → measurement → enquiry & valuation → award (s.23) → payment & R&R → possession (s.38).',
    },
    hi: {
      title: 'भूमि अधिग्रहण कैसे होता है',
      body: 'LARR अधिनियम 2013 के तहत 11 चरण होते हैं: परियोजना प्रारंभ → भूमि पहचान → SIA और सार्वजनिक सुनवाई → वैधानिक अधिसूचना (धारा 11) → आपत्तियाँ व सुनवाई (धारा 15) → घोषणा (धारा 19) → मापन → जाँच व मूल्यांकन → अवार्ड (धारा 23) → भुगतान व पुनर्वास (R&R) → कब्ज़ा (धारा 38)।',
    },
    actions: [{ label: 'Track Status', to: '/track' }],
  },
  {
    id: 'compensation',
    keywords: ['compensation', 'money', 'amount', 'value', 'rate', 'मुआवजा', 'राशि', 'भुगतान'],
    en: {
      title: 'About compensation',
      body: 'Compensation includes land value, structure value, 100% solatium (s.30), and 12% interest. After the award (s.23), payment is deposited by the Requiring Body before possession. See the per-project breakdown on the Compensation page.',
    },
    hi: {
      title: 'मुआवज़े के बारे में',
      body: 'मुआवज़े में भूमि मूल्य, भवन मूल्य, 100% सोलेशियम (धारा 30) और 12% ब्याज शामिल है। अवार्ड (धारा 23) के बाद आवश्यक निकाय (LRB) द्वारा भुगतान कब्ज़े से पहले जमा किया जाता है। प्रति-परियोजना विवरण Compensation पृष्ठ पर देखें।',
    },
    actions: [{ label: 'Compensation', to: '/track' }],
  },
  {
    id: 'rr',
    keywords: ['rr', 'rehabilitation', 'resettlement', 'relief', 'पुनर्वास', 'पुनर्वासन', 'राहत'],
    en: {
      title: 'Rehabilitation & Resettlement',
      body: 'Affected families get R&R benefits: housing unit, ₹50,000 resettlement allowance, ₹3,000/month subsistence for 12 months, and a job/annuity option. R&R is administered by the Administrator (s.43) and approved by the Commissioner (s.17(2)).',
    },
    hi: {
      title: 'पुनर्वास व पुनर्स्थापन (R&R)',
      body: 'प्रभावित परिवारों को R&R लाभ मिलते हैं: आवास इकाई, ₹50,000 पुनर्वास भत्ता, 12 माह तक ₹3,000/माह निर्वाह भत्ता, और नौकरी/वार्षिकी विकल्प। R&R का संचालन प्रशासक (धारा 43) करता है और आयुक्त (धारा 17(2)) द्वारा अनुमोदित होता है।',
    },
  },
  {
    id: 'objection',
    keywords: ['objection', 'appeal', 'file', 'complaint', 'आपत्ति', 'शिकायत', 'अपील'],
    en: {
      title: 'Filing an objection (s.15)',
      body: 'After the preliminary notification (s.11) is published, interested persons may file objections within 60 days. The Collector hears and considers objections under s.15(2); the State Government decides under s.15(3).',
    },
    hi: {
      title: 'आपत्ति दर्ज करना (धारा 15)',
      body: 'प्रारंभिक अधिसूचना (धारा 11) प्रकाशित होने के बाद इच्छुक व्यक्ति 60 दिनों के भीतर आपत्ति दर्ज कर सकते हैं। कलेक्टर धारा 15(2) के तहत आपत्तियाँ सुनते हैं; राज्य सरकार धारा 15(3) के तहत निर्णय करती है।',
    },
    actions: [{ label: 'Objection / Help', to: '/help' }],
  },
  {
    id: 'notifications',
    keywords: ['notification', 'notice', 'gazette', 'declaration', 'अधिसूचना', 'सूचना', 'गजट'],
    en: {
      title: 'Published notices',
      body: 'All public documents are here: preliminary notifications, freeze notices, declarations, SIA reports, awards, R&R approvals and possession notices. Each links back to its project.',
    },
    hi: {
      title: 'प्रकाशित सूचनाएँ',
      body: 'सभी सार्वजनिक दस्तावेज़ यहाँ उपलब्ध हैं: प्रारंभिक अधिसूचनाएँ, फ्रीज़ सूचनाएँ, घोषणाएँ, SIA रिपोर्ट, अवार्ड, R&R अनुमोदन और कब्ज़ा सूचनाएँ। प्रत्येक अपनी परियोजना से जुड़ी होती है।',
    },
    actions: [{ label: 'Notifications', to: '/notifications' }],
  },
  {
    id: 'freeze',
    keywords: ['freeze', '11(4)', 'transfer', 'sale', 'फ्रीज़', 'स्थानांतरण', 'बिक्री'],
    en: {
      title: 'Land freeze (s.11(4))',
      body: 'From the date of the preliminary notification, no sale, transfer, mortgage or mutation of the notified land may take place without the Collector’s written permission.',
    },
    hi: {
      title: 'भूमि फ्रीज़ (धारा 11(4))',
      body: 'प्रारंभिक अधिसूचना की तिथि से अधिसूचित भूमि की कोई बिक्री, हस्तांतरण, बंधक या नामांतरण कलेक्टर की लिखित अनुमति के बिना नहीं हो सकती।',
    },
  },
  {
    id: 'track',
    keywords: ['track', 'status', 'application', 'case', 'find', 'search', 'स्थिति', 'ट्रैक', 'आवेदन', 'खोज'],
    en: {
      title: 'Track your project',
      body: 'Search by Project ID, Khasra/Survey number + village, or ULPIN on the Track Status page to see current stage, pending steps, compensation, R&R and published notices.',
    },
    hi: {
      title: 'अपनी परियोजना ट्रैक करें',
      body: 'Track Status पृष्ठ पर Project ID, खसरा/सर्वे नंबर + गाँव, या ULPIN से खोजें ताकि वर्तमान चरण, बकाया कदम, मुआवज़ा, R&R और प्रकाशित सूचनाएँ देख सकें।',
    },
    actions: [{ label: 'Track Status', to: '/track' }],
  },
  {
    id: 'map',
    keywords: ['map', 'gis', 'parcel', 'plot', 'khasra', 'location', 'मानचित्र', 'जीआईएस', 'खसरा', 'प्लॉट', 'स्थान'],
    en: {
      title: 'View land on the map',
      body: 'Open the GIS Map, drill into State → District → Village, and search a parcel by Khasra/Survey number. Parcels inside an acquisition project carry a project badge.',
    },
    hi: {
      title: 'मानचित्र पर भूमि देखें',
      body: 'GIS मानचित्र खोलें, राज्य → ज़िला → गाँव तक जाएँ और खसरा/सर्वे नंबर से भूखंड खोजें। अधिग्रहण परियोजना के अंदर के भूखंड पर परियोजना बैज दिखता है।',
    },
    actions: [{ label: 'GIS Map', to: '/map' }],
  },
  {
    id: 'scheduled',
    keywords: ['scheduled', 'gram sabha', 'tribal', 'panchayat', '5th schedule', 'अनुसूचित', 'ग्राम सभा', 'जनजातीय'],
    en: {
      title: 'Scheduled Area consent (s.41(3))',
      body: 'In Scheduled Areas, prior consent of the Gram Sabha/Panchayat/Autonomous District Council is required before notification. The project page shows this compliance gate when it applies.',
    },
    hi: {
      title: 'अनुसूचित क्षेत्र सहमति (धारा 41(3))',
      body: 'अनुसूचित क्षेत्रों में अधिसूचना से पहले ग्राम सभा/पंचायत/स्वायत्त ज़िला परिषद की पूर्व सहमति आवश्यक है। लागू होने पर परियोजना पृष्ठ यह अनुपालन गेट दिखाता है।',
    },
  },
  {
    id: 'possession',
    keywords: ['possession', '38', 'surrender', 'handover', 'कब्ज़ा', 'सौंपना'],
    en: {
      title: 'Possession (s.38)',
      body: 'The Collector takes possession only after the statutory compensation and R&R requirements are satisfied/tendered. There is no override — the project must clear its gates first.',
    },
    hi: {
      title: 'कब्ज़ा (धारा 38)',
      body: 'कलेक्टर वैधानिक मुआवज़े और R&R आवश्यकताओं के पूर्ण होने के बाद ही कब्ज़ा लेते हैं। कोई विकल्प नहीं है — परियोजना को पहले अपने गेट पार करने होंगे।',
    },
  },
];

const QUICK_QUESTIONS = [
  { id: 'stage', icon: IconLayers, label: 'How acquisition works', labelHi: 'अधिग्रहण कैसे होता है' },
  { id: 'compensation', icon: IconRupee, label: 'Compensation', labelHi: 'मुआवज़ा' },
  { id: 'objection', icon: IconScale, label: 'File objection', labelHi: 'आपत्ति दर्ज करें' },
  { id: 'track', icon: IconSearch, label: 'Track my project', labelHi: 'परियोजना ट्रैक करें' },
];

// Bilingual action labels for KB entries
const ACTION_LABELS = {
  en: { 'Track Status': 'Track Status', Compensation: 'Compensation', 'Objection / Help': 'Objection / Help', Notifications: 'Notifications', 'GIS Map': 'GIS Map' },
  hi: { 'Track Status': 'स्थिति ट्रैक करें', Compensation: 'मुआवज़ा', 'Objection / Help': 'आपत्ति / सहायता', Notifications: 'सूचनाएँ', 'GIS Map': 'जीआईएस मानचित्र' },
};

function matchIntent(text) {
  const q = text.toLowerCase().trim();
  // land-status shortcut: khasra/survey + village → route to Track
  if (/(khasra|khata|survey|खसरा)/.test(q) && /(village|gaon|गाँव|गांव)/.test(q)) {
    return { id: 'track', matched: true };
  }
  for (const item of KB) {
    if (item.keywords.some((k) => q.includes(k.toLowerCase()))) {
      return { id: item.id, matched: true };
    }
  }
  return { matched: false };
}

export default function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [started, setStarted] = useState(false);
  const bodyRef = useRef(null);
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [messages]);

  const push = (m) => setMessages((prev) => [...prev, m]);

  const openBot = () => {
    setOpen(true);
    if (!started) {
      setStarted(true);
      push({ from: 'bot', text: greetingFor(isHi) });
    }
  };

  const greetingFor = (hi) =>
    hi
      ? `नमस्ते! मैं ${BRANDING.nameHindi} सहायक हूँ। अधिग्रहण, मुआवज़ा, पुनर्वास या आपत्ति के बारे में पूछें।`
      : `Hello! I am the ${APP_NAME} assistant. Ask about acquisition, compensation, R&R or objections.`;

  const send = (raw) => {
    const text = (raw ?? input).trim();
    if (!text) return;
    setInput('');
    push({ from: 'user', text });
    const res = matchIntent(text);
    if (!res.matched) {
      const fallback = isHi
        ? 'माफ़ कीजिए, मैं समझ नहीं पाया। नीचे के विकल्प आज़माएँ, या "Track Status" पृष्ठ पर जाएँ। यह कानूनी सलाह नहीं है।'
        : "Sorry, I didn't catch that. Try one of the options below, or visit the Track Status page. I'm not a legal-advice engine.";
      push({ from: 'bot', text: fallback });
      return;
    }
    const kb = KB.find((k) => k.id === res.id);
    if (!kb) return;
    const content = isHi ? kb.hi : kb.en;
    push({
      from: 'bot',
      text: content.body,
      title: content.title,
      actions: content.actions,
    });
  };

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => (open ? setOpen(false) : openBot())}
        className="fixed bottom-5 right-5 z-[60] w-14 h-14 rounded-full gradient-navy text-white shadow-2xl flex items-center justify-center hover:scale-105 transition-transform"
        aria-label={isHi ? 'सहायता चैटबॉट खोलें' : 'Open help chatbot'}
      >
        {open ? (
          <IconX size={24} />
        ) : (
          <IconMessageBubble />
        )}
      </button>

      {/* Panel */}
      {open && (
        <div className="fixed bottom-24 right-5 z-[60] w-[92vw] max-w-sm h-[70vh] max-h-[560px] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 animate-fade-in-up">
          {/* Header */}
          <div className="gradient-navy text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-saffron flex items-center justify-center">
                <IconMessageBubble size={16} />
              </div>
              <div>
                <p className="text-sm font-bold leading-none">{isHi ? `${BRANDING.nameHindi} सहायक` : `${APP_NAME} Sahayak`}</p>
                <p className="text-[10px] text-white/60 mt-0.5">{isHi ? 'द्विभाषी सहायता' : 'Bilingual assistance'}</p>
              </div>
            </div>
            <span className="text-[10px] bg-white/10 rounded-full px-2 py-0.5">{isHi ? 'हिंदी' : 'EN'}</span>
          </div>

          {/* Messages */}
          <div ref={bodyRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50">
            {messages.map((m, i) => (
              <div key={i} className={m.from === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={`max-w-[85%] ${m.from === 'user' ? 'bg-navy text-white rounded-2xl rounded-br-sm px-3 py-2' : 'bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-3 py-2'}`}>
                  {m.title && <p className={`text-xs font-bold mb-1 ${m.from === 'user' ? 'text-saffron' : 'text-navy'}`}>{m.title}</p>}
                  <p className="text-xs leading-relaxed whitespace-pre-line">{m.text}</p>
                  {m.actions && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {m.actions.map((a) => (
                        <button
                          key={a.to}
                          onClick={() => { setOpen(false); navigate(a.to); }}
                          className="text-[10px] font-bold text-brand-700 bg-brand-100 hover:bg-brand-200 rounded-full px-2.5 py-1 transition"
                        >
                          {isHi ? (ACTION_LABELS.hi[a.label] ?? a.label) : a.label} →
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Quick questions — always visible after bot replies */}
          {messages.length > 0 && (
            <div className="px-3 py-2 flex flex-wrap gap-1.5 border-t border-slate-100 bg-white">
              {QUICK_QUESTIONS.map((q) => {
                const QIcon = q.icon;
                return (
                  <button
                    key={q.id}
                    onClick={() => send(q.id)}
                    className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-600 border border-slate-200 hover:border-brand-300 hover:text-brand-700 rounded-full px-2.5 py-1 transition"
                  >
                    <QIcon size={12} />
                    {isHi ? q.labelHi : q.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Input */}
          <div className="px-3 py-2.5 border-t border-slate-200 bg-white flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && send()}
              placeholder={isHi ? 'अपना प्रश्न लिखें…' : 'Type your question…'}
              className="flex-1 text-sm border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-brand-400"
            />
            <button
              onClick={() => send()}
              className="w-9 h-9 rounded-xl gradient-navy text-white flex items-center justify-center hover:opacity-90 transition"
              aria-label={isHi ? 'संदेश भेजें' : 'Send message'}
            >
              <IconSend size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
