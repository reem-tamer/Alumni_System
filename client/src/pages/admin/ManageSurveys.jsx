import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useNotifications } from '../../context/NotificationContext';
import LoadingState from '../../components/Feedback/LoadingState';
import { api } from '../../services/api';
import { HiTrash, HiPlus, HiPencilSquare, HiChartPie, HiXMark } from 'react-icons/hi2';
import './Admin.css';

export default function ManageSurveys() {
  const { user } = useAuth();
  // get all needed fun
  const { surveys, addSurvey, updateSurvey, deleteSurvey, loading } = useData(); 
  const notify = useNotifications();
  const isLoading = loading?.surveys;
  
   // we made this memory that control the apperance of the create survey box , its default valur is false
  const [showCreate, setShowCreate] = useState(false);
 // we made this memory to save the id of the survey we weiting now or if the id is null this mean we are creating new survey
  const [editingSurveyId, setEditingSurveyId] = useState(null);
  // to save admin survey and questions
  const [newSurvey, setNewSurvey] = useState({ title: '', description: '' });
  const [questions, setQuestions] = useState([]);
  const [saving, setSaving] = useState(false);

  // confirmation system
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

  // a window for the survey statistics
  const [statsModal, setStatsModal] = useState(null);

  const [statsResponses, setStatsResponses] = useState([]);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');

  const openStatsModal = async (survey) => {
    setStatsModal(survey);
    setStatsResponses([]);
    setStatsError('');

    if (!survey?.id) return;
    if (!survey?.responses || survey.responses <= 0) return;

    setStatsLoading(true);
    try {
      const res = await api.get(`/surveys/${survey.id}/responses?limit=1000`);
      setStatsResponses(res.data || []);
    } catch (err) {
      setStatsError(err.message || 'Failed to load responses');
    } finally {
      setStatsLoading(false);
    }
  };

  const closeStatsModal = () => {
    setStatsModal(null);
    setStatsResponses([]);
    setStatsLoading(false);
    setStatsError('');
  };

  const getAnswerValue = (response, questionId) => {
    const answers = response?.answers || [];
    const found = answers.find(a => a.questionId === questionId);
    return found ? found.value : undefined;
  };

  const escapeCsvCell = (value) => {
    const str = value == null ? '' : String(value);
    return `"${str.replaceAll('"', '""')}"`;
  };

  const downloadResponsesCsv = () => {
    if (!statsModal) return;

    const questions = statsModal.questions || [];
    const header = [
      'submittedAt',
      'userName',
      'userEmail',
      ...questions.map(q => q.text || q.id),
    ];

    const rows = (statsResponses || []).map(r => {
      const row = [
        r.submittedAt ? new Date(r.submittedAt).toISOString() : '',
        r.user?.name || '',
        r.user?.email || '',
      ];

      for (const q of questions) {
        const raw = getAnswerValue(r, q.id);
        const formatted = Array.isArray(raw) ? raw.join('; ') : (raw ?? '');
        row.push(formatted);
      }

      return row;
    });

    const csv = [
      header.map(escapeCsvCell).join(','),
      ...rows.map(r => r.map(escapeCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeTitle = (statsModal.title || 'survey').replaceAll(/[^a-z0-9\-_ ]/gi, '').trim() || 'survey';
    a.href = url;
    a.download = `${safeTitle}-responses.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    // stop scrolling if the statistics page is opened 
    if (confirmDialog.isOpen || statsModal) {
      document.body.style.overflow = 'hidden'; 
    } else {
      document.body.style.overflow = 'unset'; 
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [confirmDialog.isOpen, statsModal]);

  const requestConfirm = (title, message, action) => {
    setConfirmDialog({ isOpen: true, title, message, onConfirm: action });
  };

  const closeConfirm = () => {
    setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null });
  };

  // we made this fun to remove the content of the survey if admin successfully save or post the survey
  const resetForm = () => {
    setNewSurvey({ title: '', description: '' });
    setQuestions([]);
    setEditingSurveyId(null);
    setShowCreate(false);
  };
// we made these fun to handle adding quetions in tyhe survey
  const addQuestion = () => {
    setQuestions(prev => [...prev, { text: '', type: 'textarea', options: [''], required: false }]);
  };

  // we made thus fun to handle updating and editing questions 
  // it search for the question id and update its type or content
  const updateQuestion = (idx, field, value) => {
    setQuestions(prev => prev.map((question, index) => (
      index === idx ? { ...question, [field]: value } : question
    )));
  };

  // to handle remicung the question
  const removeQuestion = (idx) => {
    setQuestions(prev => prev.filter((_, index) => index !== idx));
  };

  // add and update option go to options of certain quetion to add or edit them
  const addOption = (questionIndex) => {
    setQuestions(prev => prev.map((question, index) => (
      index === questionIndex ? { ...question, options: [...(question.options || []), ''] } : question
    )));
  };

  const updateOption = (questionIndex, optionIndex, value) => {
    setQuestions(prev => prev.map((question, index) => {
      if (index !== questionIndex) return question;
      const updatedOptions = [...(question.options || [])];
      updatedOptions[optionIndex] = value;
      return { ...question, options: updatedOptions };
    }));
  };

  //  to handle removing an option from a specific question
  const removeOption = (questionIndex, optionIndex) => {
    setQuestions(prev => prev.map((question, index) => {
      if (index !== questionIndex) return question;
      const updatedOptions = [...(question.options || [])];
      updatedOptions.splice(optionIndex, 1); // remove the specific option
      return { ...question, options: updatedOptions };
    }));
  };

  const handleCreateSurvey = async (e) => {
    e.preventDefault();
    if (saving) return;
    // we amde a filter on the question to make sure that there are no empty questions
    const validQuestions = questions.filter(q => q.text.trim());
    if (validQuestions.length === 0) return;

    setSaving(true);

      // if we are in editing mode save the old question id if not make a new id for the new question we create
    const formattedQuestions = validQuestions.map((question, index) => ({
      id: question.id || `q_${Date.now()}_${index}`,
      text: question.text,
      type: question.type,
      required: question.required || false,
      // make sure that the options are not empty
      options: ['radio', 'checkbox', 'select'].includes(question.type)
        ? (question.options || []).filter(option => option.trim())
        : undefined,
    }));

    try {
      // if we are editing an old survey
      if (editingSurveyId) {
        // the system calls the update fun and send to it the new edits the admin made
        await updateSurvey(editingSurveyId, {
          title: newSurvey.title,
          description: newSurvey.description,
          questions: formattedQuestions,
        });
        notify.success('Survey updated successfully.');
      } else {
        // if we are not in editing mode then we are creting a new survey
        await addSurvey({
          ...newSurvey,
          createdBy: user?.name || 'Admin',
          questions: formattedQuestions,
        });
        notify.success('Survey created successfully.');
      }

      resetForm();
    } catch (err) {
      notify.error(err.message || 'Failed to save survey');
    } finally {
      setSaving(false);
    }
  };

  // thif fun works only when the admin click on the edit button 
// it takes the old survey info and put its id in editing memory  and copy the content of it and put it in the text box so the admin can edit it 
  const startEdit = (survey) => {
    setEditingSurveyId(survey.id);
    setNewSurvey({ title: survey.title, description: survey.description || '' });
    setQuestions(survey.questions.map(q => ({
      ...q,
      type: q.type,
      options: q.options || [''],
      required: q.required || false
    })));
    setShowCreate(true);
  };

  // start drawing the page
  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Manage Surveys</h1>
        <button className="btn btn-primary" onClick={() => {
          // if the adding survey form  is opened it display the cancel button and if the admin click on cancel it clear the form
          if (showCreate) resetForm();
          // if the form was closed the system display the job and the add survey button
          else setShowCreate(true);
        }}>
          <HiPlus /> {showCreate ? 'Cancel' : 'Create Survey'}
        </button>
      </div>

      {/* the survey form  */}
        {/* the system display the form only if the admin click on add survey so the showcreate value become true   */}
      {showCreate && (
        <form className="admin-create-card" onSubmit={handleCreateSurvey}>
          {/* we made an if condition to chack whether we are crateing an new survey or editing old one and based on that change the title of the form */}
          <h3 className="admin-form-title">{editingSurveyId ? 'Edit Survey' : 'Create Survey'}</h3>
          <div className="admin-create-grid two-col">
            <div className="admin-field full">
               {/* make the text boxes for the content of the form and link them to the memory to save what the admin write */}
              <label>Survey Title *</label>
              <input
                required
                value={newSurvey.title}
                onChange={(e) => setNewSurvey(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter survey title"
              />
            </div>
            <div className="admin-field full">
              <label>Description</label>
              <textarea
                rows={2}
                value={newSurvey.description}
                onChange={(e) => setNewSurvey(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Brief survey description"
              />
            </div>
          </div>

          <div className="admin-questions-builder">
            <h3>Questions ({questions.length})</h3>
            {questions.map((question, questionIndex) => (
              <div key={questionIndex} className="admin-question-item">
                <div className="admin-question-header">
                  <input
                    className="admin-question-text"
                    placeholder="Question text"
                    value={question.text}
                    onChange={(e) => updateQuestion(questionIndex, 'text', e.target.value)}
                  />
                  {/* to enable seletcing the question type  */}
                  <select
                    value={question.type}
                    onChange={(e) => updateQuestion(questionIndex, 'type', e.target.value)}
                  >
                    <option value="textarea">Long Text</option>
                    <option value="radio">Multiple Choice</option>
                    <option value="checkbox">Checkboxes</option>
                    <option value="select">Dropdown</option>
                    <option value="date">Date</option>
                  </select>
                  {/* the delete button to delete the question admin added */}
                  <button type="button" className="action-btn" onClick={() => removeQuestion(questionIndex)} title="Delete question">
                    <HiTrash />
                  </button>
                </div>

                {/* Required toggle */}
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: '#374151', cursor: 'pointer', marginBottom: '8px' }}>
                  <input
                    type="checkbox"
                    checked={question.required || false}
                    onChange={(e) => updateQuestion(questionIndex, 'required', e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: '#6366f1', cursor: 'pointer' }}
                  />
                  Required question
                </label>

                {/* put a list that contain the defferent types if options  */}
                {['radio', 'checkbox', 'select'].includes(question.type) && (
                  <div className="admin-options-list">
                    {(question.options || []).map((option, optionIndex) => (
                      <div key={optionIndex} style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '8px' }}>
                        <input
                          placeholder={`Option ${optionIndex + 1}`}
                          value={option}
                          onChange={(e) => updateOption(questionIndex, optionIndex, e.target.value)}
                          style={{ flex: 1, marginBottom: 0 }}
                        />
                        {(question.options || []).length > 1 && (
                          <button 
                            type="button" 
                            className="action-btn" 
                            onClick={() => removeOption(questionIndex, optionIndex)} 
                            title="Delete option" 
                            style={{ color: '#ef4444', padding: '6px' }}
                          >
                            <HiXMark style={{ fontSize: '1.2rem' }} />
                          </button>
                        )}
                      </div>
                    ))}
                    {/* button to add option in MCQ quetions */}
                    <button type="button" className="btn btn-secondary" onClick={() => addOption(questionIndex)}>
                      Add Option
                    </button>
                  </div>
                )}
              </div>
            ))}
            {/* add question button */}
            <button type="button" className="btn btn-secondary" onClick={addQuestion}>
              <HiPlus /> Add Question
            </button>
          </div>

              {/* cancel buttons */}
          <div className="admin-create-actions">
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || questions.length === 0}>
              {saving ? 'Saving…' : (editingSurveyId ? 'Save Changes' : 'Save Survey')}
            </button>
          </div>
        </form>
      )}
{/* the table we made in the design file to organize all surveys in it  */}
      <table className="admin-table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Questions</th>
            <th>Responses</th>
            <th>Created By</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
           {/* we made a map to loop over the survey to display each */}
          {surveys.map(survey => (
            <tr key={survey.id}>
              <td><strong>{survey.title}</strong></td>
              <td>{survey.questions.length}</td>
              <td>{survey.responses || 0}</td>
              <td>{survey.createdBy}</td>
              <td>
                <div className="action-btns">
                  {/* statistics button */}
                  <button className="action-btn" onClick={() => openStatsModal(survey)} title="Show Statistics" style={{ color: '#10b981' }}>
                    <HiChartPie />
                  </button>
                 {/* edit button */}
                  <button className="action-btn edit" onClick={() => startEdit(survey)} title="Edit Survey">
                    <HiPencilSquare />
                  </button>
                  {/* delete button with the confirmation messagse */}
                  <button className="action-btn" onClick={() => requestConfirm('Delete Survey', 'Are you sure you want to delete this survey? All responses will be lost.', () => deleteSurvey(survey.id))} title="Delete">
                    <HiTrash />
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {isLoading && (
            <tr>
              <td colSpan={5} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                Loading surveys…
              </td>
            </tr>
          )}
          {/* if there are no survey */}
          {!isLoading && surveys.length === 0 && (
            <tr>
              <td colSpan={5} style={{ textAlign: 'center', color: '#9ca3af', padding: 40 }}>
                No surveys found
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* confirmation window */}
      {confirmDialog.isOpen && createPortal (
        <div className="confirm-overlay">
          <div className="confirm-box">
            <h3>{confirmDialog.title}</h3>
            <p>{confirmDialog.message}</p>
            <div className="confirm-actions">
              <button className="btn btn-secondary" onClick={closeConfirm}>Cancel</button>
              <button className="btn btn-danger" onClick={() => { confirmDialog.onConfirm(); closeConfirm(); }}>
                Yes, Delete
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* statistics window */}
      {statsModal && createPortal(
        <div className="confirm-overlay" style={{ alignItems: 'flex-start', paddingTop: '5vh' }}>
          <div className="confirm-box" style={{ width: '90%', maxWidth: '700px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #e5e7eb', paddingBottom: '15px' }}>
              <h2 style={{ margin: 0, fontSize: '1.4rem', color: '#1f2937' }}><HiChartPie style={{ marginRight: '8px', color: '#10b981' }}/> {statsModal.title} - Statistics</h2>
              <button className="action-btn" onClick={closeStatsModal} style={{ fontSize: '1.5rem' }}><HiXMark /></button>
            </div>
            {/* display total responses */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
              <p style={{ color: '#6b7280', margin: 0 }}>Total Responses: <strong>{statsModal.responses || 0}</strong></p>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                {statsLoading && <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>Loading responses…</span>}
                {!statsLoading && statsModal.responses > 0 && (
                  <button className="btn btn-secondary btn-sm" onClick={downloadResponsesCsv}>
                    Export CSV
                  </button>
                )}
              </div>
            </div>

            {statsError && (
              <div style={{ marginBottom: '18px', padding: '12px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}>
                {statsError}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {statsLoading ? (
                <LoadingState message="Loading responses…" />
              ) : statsError ? null : (
                statsModal.questions.map((q, i) => (
                <div key={q.id} style={{ background: '#f9fafb', padding: '16px', borderRadius: '8px', border: '1px solid #f3f4f6' }}>
                  <h4 style={{ margin: '0 0 12px 0', color: '#374151' }}>{i + 1}. {q.text}</h4>
                  
                  {/* draw the statistics for the MCQ questions*/}
                  {['radio', 'checkbox', 'select'].includes(q.type) ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {(q.options || []).map((opt, optIdx) => {
                        const relevant = (statsResponses || []).map(r => getAnswerValue(r, q.id));
                        const answered = relevant.filter(v => {
                          if (q.type === 'checkbox') return Array.isArray(v) && v.length > 0;
                          return typeof v === 'string' ? v.length > 0 : v != null;
                        });
                        const denom = answered.length;
                        const count = relevant.reduce((acc, v) => {
                          if (q.type === 'checkbox') return acc + (Array.isArray(v) && v.includes(opt) ? 1 : 0);
                          return acc + (v === opt ? 1 : 0);
                        }, 0);
                        const displayPercentage = denom > 0 ? Math.round((count / denom) * 100) : 0;
                        
                        return (
                          <div key={optIdx}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '4px', color: '#4b5563' }}>
                              <span>{opt}</span>
                              <span>{displayPercentage}%</span>
                            </div>
                            <div style={{ width: '100%', height: '8px', background: '#e5e7eb', borderRadius: '4px', overflow: 'hidden' }}>
                              <div style={{ width: `${displayPercentage}%`, height: '100%', background: '#6366f1', borderRadius: '4px' }}></div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {statsModal.responses > 0 && statsResponses.length === 0 && !statsLoading && !statsError ? (
                        <div style={{ padding: '12px', background: '#fff', border: '1px dashed #d1d5db', borderRadius: '6px', fontSize: '0.9rem', color: '#6b7280', textAlign: 'center' }}>
                          Responses exist but were not loaded. Use “Export CSV”.
                        </div>
                      ) : null}
                      {(statsResponses || [])
                        .map(r => {
                          const v = getAnswerValue(r, q.id);
                          return {
                            id: r.id,
                            submittedAt: r.submittedAt,
                            userName: r.user?.name,
                            userEmail: r.user?.email,
                            value: Array.isArray(v) ? v.join(', ') : v,
                          };
                        })
                        .filter(item => item.value != null && String(item.value).trim().length > 0)
                        .slice(0, 30)
                        .map(item => (
                          <div key={`${item.id}_${q.id}`} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', padding: '10px 12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
                              <span style={{ fontSize: '0.85rem', color: '#374151', fontWeight: 600 }}>{item.userName || 'Unknown User'}</span>
                              <span style={{ fontSize: '0.8rem', color: '#6b7280' }}>{item.userEmail || ''}</span>
                            </div>
                            <div style={{ fontSize: '0.9rem', color: '#111827', whiteSpace: 'pre-wrap' }}>{String(item.value)}</div>
                            {item.submittedAt && (
                              <div style={{ marginTop: '6px', fontSize: '0.78rem', color: '#9ca3af' }}>{new Date(item.submittedAt).toLocaleString()}</div>
                            )}
                          </div>
                        ))}

                      {((statsResponses || []).filter(r => {
                        const v = getAnswerValue(r, q.id);
                        return v != null && String(Array.isArray(v) ? v.join('') : v).trim().length > 0;
                      }).length === 0) && (
                        <div style={{ padding: '12px', background: '#fff', border: '1px dashed #d1d5db', borderRadius: '6px', fontSize: '0.9rem', color: '#6b7280', textAlign: 'center' }}>
                          📝 No text responses recorded for this question.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )))}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}