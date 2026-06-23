import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const { user } = useAuth();

  const [posts, setPosts] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [events, setEvents] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [surveys, setSurveys] = useState([]);
  const [appliedJobIds, setAppliedJobIds] = useState([]);
  const [userApplications, setUserApplications] = useState([]);
  const [registeredEvents, setRegisteredEvents] = useState([]);

  const [loading, setLoading] = useState({
    posts: true,
    jobs: true,
    events: true,
    announcements: true,
    surveys: true,
    appliedJobs: false,
  });

  // Load all public data on mount
  useEffect(() => {
    let cancelled = false;

    setLoading((prev) => ({
      ...prev,
      posts: true,
      jobs: true,
      events: true,
      announcements: true,
      surveys: true,
    }));

    Promise.allSettled([
      api.get('/posts'),
      api.get('/jobs'),
      api.get('/events'),
      api.get('/announcements'),
      api.get('/surveys'),
    ]).then((results) => {
      if (cancelled) return;

      const [postsRes, jobsRes, eventsRes, annoRes, surveysRes] = results;
      

      if (postsRes.status === 'fulfilled') setPosts(postsRes.value.data || []);
      else console.error(postsRes.reason);

      if (jobsRes.status === 'fulfilled') setJobs(jobsRes.value.data || []);
      else console.error(jobsRes.reason);

      if (eventsRes.status === 'fulfilled') setEvents(eventsRes.value.data || []);
      else console.error(eventsRes.reason);

      if (annoRes.status === 'fulfilled') setAnnouncements(annoRes.value.data || []);
      else console.error(annoRes.reason);

      if (surveysRes.status === 'fulfilled') setSurveys(surveysRes.value.data || []);
      else console.error(surveysRes.reason);

      setLoading((prev) => ({
        ...prev,
        posts: false,
        jobs: false,
        events: false,
        announcements: false,
        surveys: false,
      }));
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load applied jobs when user changes
  useEffect(() => {
    if (user?.role === 'alumni') {
      setLoading((prev) => ({ ...prev, appliedJobs: true }));
      api.get('/users/me/applications')
        .then(res => {
          const applications = res.data || [];
          setUserApplications(applications);
          setAppliedJobIds(applications.map(app => app.jobId).filter(Boolean));
        })
        .catch(() => {})
        .finally(() => setLoading((prev) => ({ ...prev, appliedJobs: false })));
    } else {
      setAppliedJobIds([]);
      setUserApplications([]);
      setLoading((prev) => ({ ...prev, appliedJobs: false }));
    }
  }, [user?.id, user?.role]);

  // Load event registrations when user changes (prevents cross-user UI leakage)
  useEffect(() => {
    let cancelled = false;

    // Always clear first so a new session can't inherit the previous user's state
    setRegisteredEvents([]);

    if (user?.role !== 'alumni') return () => { cancelled = true; };

    api.get('/users/me/event-registrations')
      .then((res) => {
        if (cancelled) return;
        const ids = Array.isArray(res.data) ? res.data : [];
        setRegisteredEvents(ids.map(String));
      })
      .catch(() => {
        if (cancelled) return;
        setRegisteredEvents([]);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role]);

  // Posts

  // Called from Feed.jsx after API create — just prepend to state
  const addPost = (post) => {
    setPosts(prev => [{ ...post, comments: post.comments || [] }, ...prev]);
  };

  const approvePost = async (postId) => {
    const res = await api.patch(`/admin/posts/${postId}/approve`, { approved: true });
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, isApproved: res.data.isApproved } : p));
  };

  const addComment = async (postId, comment) => {
    const res = await api.post(`/posts/${postId}/comments`, { content: comment.content });
    const newComment = res.data;
    setPosts(prev => prev.map(post =>
      post.id === postId
        ? { ...post, comments: [...(post.comments || []), newComment], commentsCount: (post.commentsCount || 0) + 1 }
        : post
    ));
  };

  const deletePost = async (postId) => {
    await api.delete(`/posts/${postId}`);
    setPosts(prev => prev.filter(p => p.id !== postId));
  };

  const updatePost = async (postId, updates) => {
    const res = await api.patch(`/posts/${postId}`, updates);
    setPosts(prev => prev.map(p => p.id === postId ? { ...p, ...res.data } : p));
  };

  const deleteComment = async (postId, commentId) => {
    await api.delete(`/posts/${postId}/comments/${commentId}`);
    setPosts(prev => prev.map(post =>
      post.id === postId
        ? { ...post, comments: (post.comments || []).filter(c => c.id !== commentId), commentsCount: Math.max(0, (post.commentsCount || 0) - 1) }
        : post
    ));
  };

  const updateComment = async (postId, commentId, updatedData) => {
    const res = await api.patch(`/posts/${postId}/comments/${commentId}`, updatedData);
    setPosts(prev => prev.map(post =>
      post.id === postId
        ? { ...post, comments: (post.comments || []).map(c => c.id === commentId ? { ...c, ...res.data } : c) }
        : post
    ));
  };

  const toggleReaction = async (postId, type) => {
    //  update UI instantly without waiting for the server
    setPosts(prev => prev.map(post => {
      if (post.id !== postId) return post;
      
      let newReactions = [...(post.reactions || [])];
      const existingIndex = newReactions.findIndex(r => String(r.userId) === String(user?.id));
      
      if (existingIndex > -1) {
        if (newReactions[existingIndex].type === type) {
          newReactions.splice(existingIndex, 1); // remove reaction (unlike)
        } else {
          newReactions[existingIndex].type = type; // change reaction type
        }
      } else {
        // add new reaction with user details
        newReactions.push({ 
          userId: String(user?.id), 
          type, 
          name: user?.name, 
          avatar: user?.profileImage || user?.avatar || null,
          role: user?.role
        });
      }
      return { ...post, reactions: newReactions };
    }));

    // send request to Backend 
    try {
      const res = await api.post(`/posts/${postId}/react`, { type });
      let backendReactions = null;
      if (res?.data?.data && Array.isArray(res.data.data)) {
        backendReactions = res.data.data;
      } else if (res?.data && Array.isArray(res.data)) {
        backendReactions = res.data;
      } else if (Array.isArray(res)) {
        backendReactions = res;
      }

      // sync with exact backend data ONLY if valid array returned
      if (backendReactions) {
        setPosts(prev => prev.map(post => 
          post.id === postId ? { ...post, reactions: backendReactions } : post
        ));
      }
    } catch (err) {
      console.error("Failed to toggle reaction", err);
    }
  };

  // Jobs

  const addJob = async (job) => {
    const res = await api.post('/jobs', job);
    setJobs(prev => [res.data, ...prev]);
  };

  const updateJob = async (jobId, updates) => {
    const res = await api.patch(`/jobs/${jobId}`, updates);
    setJobs(prev => prev.map(j => j.id === jobId ? res.data : j));
  };

  const applyToJob = async (jobId) => {
    if (appliedJobIds.includes(jobId)) return;
    const res = await api.post(`/jobs/${jobId}/apply`, {});
    setAppliedJobIds(prev => [...prev, jobId]);
    if (res.data?.job) {
      setJobs(prev => prev.map(j => j.id === jobId ? res.data.job : j));
    }
  };

  const deleteJob = async (jobId) => {
    await api.delete(`/jobs/${jobId}`);
    setJobs(prev => prev.filter(j => j.id !== jobId));
  };

  // Events

  const addEvent = async (event) => {
    const res = await api.post('/events', event);
    setEvents(prev => [res.data, ...prev]);
  };

  const registerForEvent = async (eventId) => {
    if (registeredEvents.includes(eventId)) return;
    const res = await api.post(`/events/${eventId}/register`, {});
    setRegisteredEvents(prev => [...prev, eventId]);
    if (res.data?.id) {
      setEvents(prev => prev.map(e => e.id === eventId ? res.data : e));
    }
  };

  const updateEvent = async (eventId, updates) => {
    const res = await api.patch(`/events/${eventId}`, updates);
    setEvents(prev => prev.map(e => e.id === eventId ? res.data : e));
  };

  const unregisterFromEvent = async (eventId) => {
    const res = await api.delete(`/events/${eventId}/register`);
    setRegisteredEvents(prev => prev.filter(id => id !== eventId));
    if (res.data?.id) {
      setEvents(prev => prev.map(e => e.id === eventId ? res.data : e));
    } else {
      // Fallback: decrement locally
      setEvents(prev => prev.map(e =>
        e.id === eventId ? { ...e, registered: Math.max(0, (e.registered || 0) - 1) } : e
      ));
    }
  };

  const deleteEvent = async (eventId) => {
    await api.delete(`/events/${eventId}`);
    setEvents(prev => prev.filter(e => e.id !== eventId));
  };

  // Announcements

  const addAnnouncement = async (announcement) => {
    const res = await api.post('/announcements', announcement);
    setAnnouncements(prev => [res.data, ...prev]);
  };

  const updateAnnouncement = async (id, updates) => {
    const res = await api.patch(`/announcements/${id}`, updates);
    setAnnouncements(prev => prev.map(a => a.id === id ? res.data : a));
  };

  const deleteAnnouncement = async (id) => {
    await api.delete(`/announcements/${id}`);
    setAnnouncements(prev => prev.filter(a => a.id !== id));
  };

  // Surveys

  const addSurvey = async (survey) => {
    const res = await api.post('/surveys', survey);
    setSurveys(prev => [res.data, ...prev]);
  };

  const deleteSurvey = async (id) => {
    await api.delete(`/surveys/${id}`);
    setSurveys(prev => prev.filter(s => s.id !== id));
  };

  const updateSurvey = async (id, updates) => {
    const res = await api.patch(`/surveys/${id}`, updates);
    setSurveys(prev => prev.map(s => s.id === id ? res.data : s));
  };

  const submitSurveyResponse = async (surveyId, answers) => {
    const res = await api.post(`/surveys/${surveyId}/responses`, { answers });
    const updatedSurvey = res.data?.survey;

    if (updatedSurvey?.id) {
      setSurveys((prev) => prev.map((s) => (s.id === updatedSurvey.id ? updatedSurvey : s)));
    } else {
      // Fallback: increment locally if server didn't return updated survey
      setSurveys((prev) =>
        prev.map((s) =>
          s.id === surveyId
            ? { ...s, responses: (s.responses || 0) + 1 }
            : s
        )
      );
    }

    return res;
  };

  return (
    <DataContext.Provider value={{
      loading,
      posts, addPost, addComment, deletePost, updatePost, deleteComment, updateComment, approvePost, toggleReaction,
      jobs, addJob, updateJob, deleteJob, applyToJob, appliedJobIds, userApplications, jobApplications: {},
      events, addEvent, registerForEvent, unregisterFromEvent, deleteEvent, registeredEvents, updateEvent,
      announcements, addAnnouncement, updateAnnouncement, deleteAnnouncement,
      surveys, addSurvey, deleteSurvey, updateSurvey, submitSurveyResponse,
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData must be used within a DataProvider');
  return context;
}
