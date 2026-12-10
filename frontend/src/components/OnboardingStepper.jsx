import React, { useState } from 'react';

const OnboardingStepper = ({ onComplete }) => {
  const [step, setStep] = useState(0);
  const [responses, setResponses] = useState({ area: '', interests: [], objective: '' });
  const [error, setError] = useState('');

  const questions = [
    {
      id: 'area',
      question: '¿Cuál es tu área profesional?',
      type: 'select',
      options: ['Legal', 'IA', 'Health', 'Empresas', 'Eventos', 'Empleos', 'Otra'],
    },
    {
      id: 'interests',
      question: '¿Qué tipo de contenido te interesa más?',
      type: 'multiselect',
      options: ['news', 'videos', 'jobs', 'events', 'studies', 'ai'],
    },
    {
      id: 'objective',
      question: '¿Cuál es tu objetivo principal?',
      type: 'select',
      options: ['connect', 'jobs', 'learn', 'share'],
    },
  ];

  const current = questions[step];

  const handleChange = (e) => {
    const { value, name } = e.target;
    if (name === 'interests') {
      const has = responses.interests.includes(value);
      setResponses({
        ...responses,
        interests: has ? responses.interests.filter(i => i !== value) : [...responses.interests, value],
      });
    } else {
      setResponses({ ...responses, [name]: value });
    }
  };

  const complete = () => {
    if (!responses.area || !responses.objective) {
      setError('Responde todas las preguntas');
      return;
    }
    onComplete(responses);
  };

  return (
    <div style={{ padding: '2rem', maxWidth: 560, margin: '0 auto', borderRadius: 20, background: '#FFFFFF', boxShadow: '0 10px 30px rgba(11,31,58,0.08)' }}>
      <h3 style={{ margin: '0 0 1rem', fontSize: '1.25rem', color: '#0B1F3A' }}>Bienvenido</h3>
      <p style={{ margin: '0 0 1.5rem', color: 'rgba(11,31,58,0.6)' }}>3 preguntas rápidas para personalizar tu experiencia</h3>

      {error && <p style={{ color: '#B91C1C', margin: '0 0 1rem' }}>{error}</p>}

      <div style={{ margin: '0 0 1rem' }}>
        <strong>{current.question}</strong>
        {current.type === 'select' && (
          <select
            style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid #D1D5DB' }}
            value={responses[current.id] || ''}
            onChange={(e) => setResponses({ ...responses, [current.id]: e.target.value })}
          >
            <option value="" disabled>{current.options[0]}</option>
            {current.options.map(opt => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        )}
        {current.type === 'multiselect' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {current.options.map(opt => (
              <button
                key={opt}
                type="button"
                style={{
                  padding: '0.3rem 0.6rem', borderRadius: '9999px',
                  border: `1px solid ${responses.interests.includes(opt) ? '#00C896' : '#D1D5DB'}`,
                  background: responses.interests.includes(opt) ? '#00C89614' : '#FFFFFF',
                  color: responses.interests.includes(opt) ? '#00A277' : '#374151',
                  fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
                } onClick={() => setResponses({ ...responses, interests: responses.interests.includes(opt) ? responses.interests.filter(i => i !== opt) : [...responses.interests, opt] })}
              >
                {opt}
              </button>
            ))}
          </div>
        )}
        {current.type === 'select' && current.id === 'objective' && (
          <select
            style={{ width: '100%', padding: '0.5rem', borderRadius: 8, border: '1px solid #D1D5DB' }}
            value={responses.objective || ''}
            onChange={(e) => setResponses({ ...responses, objective: e.target.value })}
          >
            <option value="" disabled>Selecciona tu objetivo</option>
            {current.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
          </select>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
        <button onClick={() => step > 0 && setStep(step - 1)} style={{ padding: '0.5rem 1rem', borderRadius: 9999, border: 'none', background: 'transparent', color: '#6B7280', fontSize: '0.8rem' }}>Anterior</button>
        <button onClick={complete} style={{ padding: '0.7rem 1.2rem', borderRadius: 9999, border: 'none', background: '#00C896', color: '#0B1F3A', fontWeight: 700, cursor: responses.area && responses.objective ? 'pointer' : 'disabled' disabled={!responses.area || !responses.objective} }}>Completar</button>
      </div>
    </div>
  );
};

export default OnboardingStepper;