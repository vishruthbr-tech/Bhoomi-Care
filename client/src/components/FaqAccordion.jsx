import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import './FaqAccordion.css';

function FaqAccordion({ items }) {
  const [openIndex, setOpenIndex] = useState(0);

  function toggleItem(index) {
    setOpenIndex((prev) => (prev === index ? -1 : index));
  }

  return (
    <div className="faq-list">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        return (
          <div key={item.question} className="faq-item">
            <button
              type="button"
              className="faq-trigger"
              aria-expanded={isOpen}
              onClick={() => toggleItem(index)}
            >
              <span>{item.question}</span>
              {isOpen ? (
                <ChevronUp size={20} aria-hidden="true" />
              ) : (
                <ChevronDown size={20} aria-hidden="true" />
              )}
            </button>
            {isOpen && (
              <div className="faq-answer">
                <p>{item.answer}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default FaqAccordion;

