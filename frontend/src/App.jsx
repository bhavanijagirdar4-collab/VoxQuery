import { useState, useRef } from 'react';

export default function App() {
  const [query, setQuery] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const recognitionRef = useRef(null);

  const speak = (text) => {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.05;
    window.speechSynthesis.speak(utterance);
  };

  const handleAsk = async (textToAsk) => {
    const cleanPrompt = textToAsk.trim();
    if (!cleanPrompt) return;

    setLoading(true);
    try {
      const res = await fetch('http://localhost:5000/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: cleanPrompt })
      });
      const data = await res.json();
      const answer = data.answer || data.error;

      setHistory((prev) => [{ q: cleanPrompt, a: answer, source: data.source || 'Error' }, ...prev]);
      speak(answer);
    } catch {
      setHistory((prev) => [{ q: cleanPrompt, a: 'Backend server unreachable.', source: 'System' }, ...prev]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Your browser does not support Speech Recognition. Use Chrome or Edge.');
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setQuery(transcript);
      handleAsk(transcript);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  return (
    <div className="container">
      <header>
        <h1>VoxQuery</h1>
        <p>MCP-Powered Voice Assistant (SQLite + Web Search + Ollama)</p>
      </header>

      <div className="controls">
        <button className={`mic-btn ${listening ? 'active' : ''}`} onClick={toggleVoice}>
          {listening ? 'Listening...' : 'Speak'}
        </button>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAsk(query)}
          placeholder="Ask about company sales, employees, or search the web..."
        />
        <button className="send-btn" onClick={() => handleAsk(query)} disabled={loading}>
          {loading ? 'Thinking...' : 'Ask'}
        </button>
      </div>

      <div className="feed">
        {history.map((item, idx) => (
          <div key={idx} className="card">
            <div className="badge">{item.source}</div>
            <p className="question"><strong>You:</strong> {item.q}</p>
            <p className="answer"><strong>VoxQuery:</strong> {item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}