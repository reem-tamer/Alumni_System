import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
// to bring servuys
import { useData } from '../context/DataContext';
import { useNotifications } from '../context/NotificationContext';
import LoadingState from '../components/Feedback/LoadingState';
import { HiClipboardDocumentList, HiTrash, HiChevronRight, HiArrowLeft, HiCheck } from 'react-icons/hi2';
import './Surveys.css';

// make survey fun
export default function Surveys() {
  // get current user info
  const { user } = useAuth();
  const userId = user?.id;
  const userRole = user?.role;
  // get survey and delete survey funs
  const { surveys, deleteSurvey, submitSurveyResponse, loading } = useData();
  const notify = useNotifications();
  const isLoadingSurveys = loading?.surveys;
  // active survey to know which servuy is currently open
  const [activeSurvey, setActiveSurvey] = useState(null);
  // to save user responses in each question 
  const [responses, setResponses] = useState({});
  // to know if the user submit the survey or no 
  const [submitted, setSubmitted] = useState({});
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Load completed surveys from server so refresh doesn't reset completion state
  useEffect(() => {
    if (!userId || userRole !== 'alumni') {
      setSubmitted({});
      setLoadingSubmissions(false);
      return;
    }

    setLoadingSubmissions(true);
    api.get('/surveys/me/submissions')
      .then(res => {
        const ids = res.data || [];
        const next = {};
        ids.forEach((id) => { next[id] = true; });
        setSubmitted(next);
      })
      .catch(() => {
        // non-critical
      })
      .finally(() => setLoadingSubmissions(false));
  }, [userId, userRole]);

  // this fun works only when the user write any answer to quations
  const handleResponseChange = (qId, value) => {
    // it save the answer of the quetion by the question id 
    setResponses(prev => ({ ...prev, [qId]: value }));
  };

  const handleSubmitSurvey = async (surveyId) => {
    if (submitting) return;
    try {
      setSubmitting(true);
      await submitSurveyResponse(surveyId, responses);
      setSubmitted(prev => ({ ...prev, [surveyId]: true }));
      setResponses({});
      setTimeout(() => setActiveSurvey(null), 3000);
    } catch (err) {
      if (err.message?.includes('ALREADY_SUBMITTED') || err.message?.toLowerCase().includes('already')) {
        setSubmitted(prev => ({ ...prev, [surveyId]: true }));
        setTimeout(() => setActiveSurvey(null), 3000);
      } else {
        notify.error(`Failed to submit survey: ${err.message}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Survey response form view

  // if there is an active survey search for its id  and display it 
  if (activeSurvey) {
    if (isLoadingSurveys) {
      return (
        <div className="surveys-page">
          <LoadingState message="Loading survey…" />
        </div>
      );
    }

    if (userRole === 'alumni' && loadingSubmissions) {
      return (
        <div className="surveys-page">
          <LoadingState message="Checking your submissions…" />
        </div>
      );
    }

    const survey = surveys.find(s => s.id === activeSurvey);
    // if it doeanot find it  display a white screen 
    if (!survey) return null;

    // check if submitting this survey is active 
    if (submitted[activeSurvey]) {
      // if yes draw the screen of the submitting the survey 
      return (
        <div className="surveys-page">
          <div className="survey-submitted">
            <div className="submitted-icon"><HiCheck /></div>
            <h2>Thank you!</h2>
            <p>Your response to "{survey.title}" has been submitted successfully.</p>
            {/* Back to surveys button when user click on it it return him to main page of surveys and make submit state null */}
            <button className="btn btn-primary" onClick={() => setActiveSurvey(null)}>
              Back to Surveys
            </button>
          </div>
        </div>
      );
    }

//  if user doesnot submit then the survey is open to response and edit responses 
    return (
      <div className="surveys-page">
        {/* draw the button of Back to surveys */}
        <button className="back-btn" onClick={() => setActiveSurvey(null)}>
          <HiArrowLeft /> Back to Surveys
        </button>
        {/* make the survey card that will contain survey content  */}
        <div className="survey-form-card">
          <div className="survey-form-header">
            <h2>{survey.title}</h2>
            <p>{survey.description}</p>
          </div>
          {/* questions container */}
          <div className="survey-questions">
            {/* we made a map to display each question with the index to display the no of q  */}
            {survey.questions.map((q, idx) => (
              // a container for each question 
              <div key={q.id} className="survey-question">
                <label className="question-label">
                  {/* display the question number  idx+1 beacuse coding start from 0 */}
                  <span className="question-number">{idx + 1}</span>
                  {/* display the question text  */}
                  {q.text}
                  {q.required && <span style={{ color: '#ef4444', marginLeft: '4px', fontWeight: 700 }}>*</span>}
                </label>
                {/* free-text answer (textarea) */}
                {q.type === 'textarea' && (
                  // draw an eassay box
                  <textarea
                    rows={3}
                    placeholder="Your answer..."
                    value={responses[q.id] || ''}
                    onChange={e => handleResponseChange(q.id, e.target.value)}
                  />
                )}
                {/* if the question is MCQ loop over all choices and print each*/}
                {q.type === 'radio' && q.options?.map((opt, i) => (
                  <label key={i} className="radio-option">
                    {/* draw the circle of the option */}
                    <input
                      type="radio"
                      // link all choices with the quetion 
                      name={q.id}
                      // the value of the option circle is the choice itself
                      value={opt}
                      // the circle will be filled if user choose it
                      checked={responses[q.id] === opt}
                      onChange={e => handleResponseChange(q.id, e.target.value)}
                    />
                    {/* write the option name beside the circle */}
                    <span>{opt}</span>
                  </label>
                ))}
                {/* if the question is checkbox  that accept user select many choices */} 
                {/* map over the choices and display them */}
                {q.type === 'checkbox' && q.options?.map((opt, i) => (
                  <label key={i} className="checkbox-option">
                    <input
                    // draw the square of the choice
                      type="checkbox"
                      // it will be fiiled if the user chose it
                      checked={(responses[q.id] || []).includes(opt)}

                      // when user chose it, system calls the responseChange fun and send to it the list of 
                      // choices the user selected and if he unselect an option remove that choice from the list
                      onChange={e => {
                        const current = responses[q.id] || [];
                        handleResponseChange(q.id,
                          e.target.checked ? [...current, opt] : current.filter(v => v !== opt)
                        );
                      }}
                    />
                    {/* write the choices labels beside the squares */}
                    <span>{opt}</span>
                  </label>
                ))}
                {/* if the question a dropdown  */}
                {q.type === 'select' && (
                  // draw a kist and kinj it to the memory 
                  <select
                    value={responses[q.id] || ''}
                    // save the choice the user select
                    onChange={e => handleResponseChange(q.id, e.target.value)}
                  >
                    {/* the default option  that apper before the user select an option */}
                    <option value="">Select an option...</option>
                    {/* a amp to display the options */}
                    {q.options?.map((opt, i) => (
                      <option key={i} value={opt}>{opt}</option>
                    ))}
                  </select>
                )}
                {/* if the quation is a date  */}
                {/* make the type date to display the calender to enable user identify the date */}
                {q.type === 'date' && (
                  <input
                    type="date"
                    value={responses[q.id] || ''}
                    // link the value and save
                    onChange={e => handleResponseChange(q.id, e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
          {/* the submit button  */}
          {(() => {
            const missingRequired = survey.questions.filter(q => {
              if (!q.required) return false;
              const val = responses[q.id];
              if (val === undefined || val === null || val === '') return true;
              if (Array.isArray(val) && val.length === 0) return true;
              return false;
            });
            return (
              <div className="survey-form-actions">
                {missingRequired.length > 0 && (
                  <p style={{ color: '#ef4444', fontSize: '0.9rem', margin: '0 0 8px 0' }}>
                    Please answer all required (*) questions before submitting.
                  </p>
                )}
                <button className="btn btn-primary" disabled={submitting || missingRequired.length > 0} onClick={() => handleSubmitSurvey(activeSurvey)}>
                  {submitting ? 'Submitting…' : 'Submit Survey'}
                </button>
              </div>
            );
          })()}
        </div>
      </div>
    );
  }

  // if there is any survey open  display the main survey page that contains all available surveys
  return (
    <div className="surveys-page">
      <div className="page-header">
        <div>
          <h1>Surveys</h1>
          <p>Participate in surveys and help shape the alumni community</p>
        </div>
      </div>

      {/* we made a grif to order the surveys */}
      <div className="surveys-grid">
        {isLoadingSurveys ? (
          <div style={{ gridColumn: '1 / -1' }}>
            <LoadingState message="Loading surveys…" />
          </div>
        ) : (
          <>
            {/* map over the survey list to display all surveys, each survey in a seperate card */}
            {surveys.map(survey => (
              <div key={survey.id} className="survey-card">
                <div className="survey-card-header">
                  <div className="survey-icon"><HiClipboardDocumentList /></div>
                  <div>
                    <h3>{survey.title}</h3>
                    <p className="survey-desc">{survey.description}</p>
                  </div>
                  {/* if the user is admin draw the delete button  */}
                  {user?.role === 'admin' && (
                    <button className="delete-btn" onClick={() => deleteSurvey(survey.id)}><HiTrash /></button>
                  )}
                </div>
                {/* survey details */}
                <div className="survey-card-info">
                  {/* display the no of quations in the survey */}
                  <span>{survey.questions.length} question{survey.questions.length !== 1 ? 's' : ''}</span>
                  <span>By {survey.createdBy}</span>
                  {/* display no of responses */}
                  <span>{survey.responses} response{survey.responses !== 1 ? 's' : ''}</span>
                </div>
                <div className="survey-card-footer">
                  {/* check if the user submit this survey before */}
                  {userRole === 'alumni' && loadingSubmissions ? (
                    <button className="btn btn-primary" disabled>
                      Loading…
                    </button>
                  ) : submitted[survey.id] ? (
                    // if yes draw the completed badge 
                    <span className="completed-badge"><HiCheck /> Completed</span>
                    // if no draw the button to take the survey
                  ) : (
                    <button className="btn btn-primary" onClick={() => setActiveSurvey(survey.id)}>
                      Take Survey <HiChevronRight />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {/* if there is no survey */}
            {surveys.length === 0 && (
              <div className="empty-state">
                <HiClipboardDocumentList className="empty-icon" />
                <p>No surveys available</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
