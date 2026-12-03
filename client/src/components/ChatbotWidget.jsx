import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, Mic, MicOff, Send, Volume2, X } from 'lucide-react';
import api from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import './ChatbotWidget.css';

const QUICK_PROMPTS = {
  en: ['What is Soil pH?', 'Explain NPK values', 'How to book a soil test?', 'How to track sample?'],
  kn: ['ಮಣ್ಣಿನ pH ಎಂದರೇನು?', 'NPK ಮೌಲ್ಯಗಳನ್ನು ವಿವರಿಸಿ', 'ಮಣ್ಣು ಪರೀಕ್ಷೆ ಬುಕ್ ಮಾಡುವುದು ಹೇಗೆ?', 'ಮಾದರಿ ಟ್ರ್ಯಾಕ್ ಮಾಡುವುದು ಹೇಗೆ?'],
};

function ChatbotWidget() {
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [chatLang, setChatLang] = useState(language === 'kn' ? 'kn' : 'en');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState([]);

  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
  const speechSupported = Boolean(SpeechRecognition);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    setChatLang(language === 'kn' ? 'kn' : 'en');
  }, [language]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  function speakText(text) {
    if (!ttsSupported || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = chatLang === 'kn' ? 'kn-IN' : 'en-IN';
    window.speechSynthesis.speak(utterance);
  }

  async function sendQuery(textToSend) {
    const trimmed = String(textToSend || '').trim();
    if (!trimmed || sending) return;

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setSending(true);

    try {
      const res = await api.post('/chatbot/ask', {
        message: trimmed,
        language: chatLang,
      });
      const reply = res.data.data;
      setMessages((prev) => [
        ...prev,
        {
          role: 'bot',
          title: reply.title,
          text: reply.answer,
          source: reply.source,
          disclaimer: reply.disclaimer,
          adviceType: reply.adviceType,
          navigateTo: reply.navigateTo,
        },
      ]);

      if (reply.topic === 'navigation' && reply.navigateTo) {
        navigate(reply.navigateTo);
      }
    } catch (_err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'bot',
          title: chatLang === 'kn' ? 'ದೋಷ' : 'Connection Issue',
          text:
            chatLang === 'kn'
              ? 'ಕ್ಷಮಿಸಿ, ಸಹಾಯಕನನ್ನು ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
              : 'Sorry, I could not reach the assistant right now. Please try again.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function toggleVoiceInput() {
    if (!speechSupported) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = chatLang === 'kn' ? 'kn-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput(transcript);
        sendQuery(transcript);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        className="cb-launcher no-print"
        onClick={() => setIsOpen(true)}
        aria-label="Open Smart Soil Assistant"
      >
        <MessageCircle size={20} />
        <span>{chatLang === 'kn' ? 'ಕೃಷಿ ಸಹಾಯಕ' : 'Soil Assistant'}</span>
      </button>
    );
  }

  return (
    <div className="cb-panel no-print" role="dialog" aria-label="Agricultural Assistance Chatbot">
      <div className="cb-header">
        <div className="cb-header-title">
          <MessageCircle size={18} />
          <span>{chatLang === 'kn' ? 'ಸ್ಮಾರ್ಟ್ ಸಾಯಿಲ್ ಸಹಾಯಕ' : 'Smart Soil Assistant'}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className="cb-lang-btn"
            onClick={() => setChatLang((prev) => (prev === 'en' ? 'kn' : 'en'))}
          >
            {chatLang === 'en' ? 'ಕನ್ನಡ' : 'English'}
          </button>
          <button
            type="button"
            className="cb-lang-btn"
            onClick={() => setIsOpen(false)}
            aria-label="Close assistant"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="cb-messages">
        {messages.length === 0 && (
          <div className="cb-msg cb-msg-bot">
            <strong>
              {chatLang === 'kn'
                ? 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?'
                : 'Hello! How can I help you today?'}
            </strong>
            <div style={{ marginTop: '4px' }}>
              {chatLang === 'kn'
                ? 'ಮಣ್ಣಿನ pH, NPK, ವರದಿಗಳು, ಬುಕಿಂಗ್, ಮಾದರಿ ಟ್ರ್ಯಾಕಿಂಗ್ ಅಥವಾ ಧ್ವನಿ ನ್ಯಾವಿಗೇಷನ್ (ಉದಾ: "Book test") ಬಗ್ಗೆ ಕೇಳಿ.'
                : 'Ask about Soil pH, NPK, soil reports, booking, sample tracking, or say "Go to dashboard" / "Book test" for voice navigation.'}
            </div>
          </div>
        )}

        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`cb-msg ${m.role === 'user' ? 'cb-msg-user' : 'cb-msg-bot'}`}
          >
            {m.title && (
              <div style={{ fontWeight: 700, color: 'var(--green-900)', marginBottom: '4px' }}>
                {m.title}
              </div>
            )}
            <div>{m.text}</div>

            {m.role === 'bot' && (
              <div className="cb-msg-meta">
                {m.adviceType && (
                  <div style={{ fontWeight: 600 }}>
                    {m.adviceType === 'unsupported_redirect'
                      ? 'Policy Notice'
                      : 'General Guidance'}
                    {m.source ? ` · ${m.source}` : ''}
                  </div>
                )}
                {m.disclaimer && <div style={{ marginTop: '4px' }}>{m.disclaimer}</div>}
                <div style={{ display: 'flex', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                  {ttsSupported && (
                    <button
                      type="button"
                      className="cb-chip"
                      onClick={() => speakText(m.text)}
                    >
                      <Volume2 size={12} style={{ display: 'inline', marginRight: '4px' }} />
                      {chatLang === 'kn' ? 'ಕೇಳಿ' : 'Listen'}
                    </button>
                  )}
                  {m.navigateTo && (
                    <button
                      type="button"
                      className="cb-chip"
                      onClick={() => navigate(m.navigateTo)}
                    >
                      {chatLang === 'kn' ? 'ಪುಟಕ್ಕೆ ಹೋಗಿ' : 'Open Page'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="cb-quick-chips">
        {QUICK_PROMPTS[chatLang].map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="cb-chip"
            onClick={() => sendQuery(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      <form
        className="cb-input-row"
        onSubmit={(e) => {
          e.preventDefault();
          sendQuery(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={chatLang === 'kn' ? 'ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ...' : 'Ask a soil question...'}
        />
        {speechSupported && (
          <button
            type="button"
            className={`cb-icon-btn ${listening ? 'cb-icon-btn-active' : ''}`}
            onClick={toggleVoiceInput}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            title={listening ? 'Listening...' : 'Voice input'}
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}
        <button
          type="submit"
          className="cb-icon-btn"
          disabled={sending}
          aria-label="Send message"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}

export default ChatbotWidget;
