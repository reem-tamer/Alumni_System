// import the temporery memory to save what user write in posts 
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useNotifications } from '../context/NotificationContext';
import LoadingState from '../components/Feedback/LoadingState';
import { api } from '../services/api';
import { containsProfanity } from '../utils/profanity';
import { HiPaperAirplane, HiChatBubbleLeft, HiTrash, HiPencilSquare, HiCheck, HiXMark, HiPhoto, HiShieldCheck, HiHandThumbUp, HiHeart, HiLightBulb, HiVideoCamera } from 'react-icons/hi2';
import { FaHandsClapping } from 'react-icons/fa6';
// 🟢 MODIFIED: Import useLocation to read the ?postId from the URL
import { Link, useLocation } from 'react-router-dom';
import './Feed.css';

// make time ago fun to convert the date to (3 hours ago , 2 days ago and so on )
function timeAgo(dateStr) {
  // we made var to calculate the difference between the post time and the current time
  const diff = Date.now() - new Date(dateStr).getTime();
  // convert the difference to mins 
  const mins = Math.floor(diff / 60000);
  // if mintus < 60 put m beside the number
  if (mins < 60) return `${mins}m ago`;
  // convert mintus to hours 
  const hours = Math.floor(mins / 60);
  // if hours less than 24 put h beside the number 
  if (hours < 24) return `${hours}h ago`;
  // convert the hours to days
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// function to get reaction styling based on type
const getReactionDetails = (type) => {
  switch (type) {
    case 'like': return { icon: <HiHandThumbUp />, color: '#0a66c2', label: 'Like' };
    case 'celebrate': return { icon: <FaHandsClapping />, color: '#0a9826', label: 'Celebrate' };
    case 'support': return { icon: <HiHeart />, color: '#ec4899', label: 'Support' };
    case 'insightful': return { icon: <HiLightBulb />, color: '#f59e0b', label: 'Insightful' };
    default: return { icon: <HiHandThumbUp />, color: '#65676b', label: 'Like' };
  }
};

// start making the feed fun 
export default function Feed() {
  // get the user info
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  // get the approvePost function from the Data Context
  const { posts, addPost, addComment, deletePost, updatePost, deleteComment, updateComment, approvePost, toggleReaction, loading } = useData();
  const notify = useNotifications();
  
  // 🟢 NEW: Get the post ID from URL to scroll to it
  const location = useLocation();
  const targetPostId = new URLSearchParams(location.search).get('postId');
  
  // we made a temporary memory to save what user write in the post 
  const [newPost, setNewPost] = useState('');
  // to save what user write in the commemts (we save comments as objects and save commemts of each post on their owns by a key )
  const [commentTexts, setCommentTexts] = useState({});
  // expanded comments to know which posts the user click on it to open the comments
  const [expandedComments, setExpandedComments] = useState({});
  // this var save the post id the user editting it now 
  const [editingPostId, setEditingPostId] = useState(null);
  //  this var save the content that was edited 
  const [editingContent, setEditingContent] = useState('');
  
  const [selectedImage, setSelectedImage] = useState(null); // object URL for preview
  const [selectedFile, setSelectedFile] = useState(null);   // actual File for upload
  const [previewType, setPreviewType] = useState(null); //  to know if preview is image, video, or doc

  const [isPosting, setIsPosting] = useState(false);
  // make a memory to save the id of the comment and editting its content 
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentContent, setEditingCommentContent] = useState('');

  // we made a confirmation dialog to requsit confirm from the user if he click on delete any post or comment
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

  // state for the reactions list 
  const [reactionModal, setReactionModal] = useState({ isOpen: false, reactions: [] });

  // filter the posts before drawing them on the screen
  // Sort so pending posts (isApproved === false) always appear at the top for admins
  const visiblePosts = posts
    .filter(post => post.isApproved !== false || post.authorId === user?.id || isAdmin)
    .sort((a, b) => {
      const aPending = a.isApproved === false ? 0 : 1;
      const bPending = b.isApproved === false ? 0 : 1;
      return aPending - bPending;
    });

  //  auto-Scroll and highlight Logic if almni click on a post in alumni profile he goes to the post in the alumni feed
  useEffect(() => {
    if (targetPostId && visiblePosts.length > 0 && !loading?.posts) {
      setTimeout(() => {
        const element = document.getElementById(`post-${targetPostId}`);
        if (element) {
          // scroll to the post
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const originalBorder = element.style.border;
          const originalShadow = element.style.boxShadow;
          const originalTransition = element.style.transition;
          
          element.style.transition = 'all 0.5s ease-in-out';
          element.style.boxShadow = '0 0 0 4px rgba(99, 102, 241, 0.4)';
          element.style.border = '1px solid #4f46e5';
          
          // remove highlight after 3 sec
          setTimeout(() => {
            element.style.boxShadow = originalShadow;
            element.style.border = originalBorder;
            element.style.transition = originalTransition;
          }, 3000);
        }
      }, 300);
    }
  }, [targetPostId, visiblePosts, loading?.posts]);

  useEffect(() => {
    if (confirmDialog.isOpen || reactionModal.isOpen) {
      document.body.style.overflow = 'hidden'; 
    } else {
      document.body.style.overflow = 'unset'; 
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [confirmDialog.isOpen, reactionModal.isOpen]);


  const requestConfirm = (title, message, action) => {
    setConfirmDialog({ isOpen: true, title, message, onConfirm: action });
  };
  const closeConfirm = () => {
    setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null });
  };


  //  handlers for all types of attachments
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      if (file.type.startsWith('image/')) {
         setSelectedImage(URL.createObjectURL(file)); 
         setPreviewType('image');
      } else if (file.type.startsWith('video/')) {
         setSelectedImage(URL.createObjectURL(file));
         setPreviewType('video');
      } 
    }
  };

  const clearAttachment = () => {
    setSelectedImage(null);
    setSelectedFile(null);
    setPreviewType(null);
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (isPosting) return;
    const trimmedPost = newPost.trim();
    if (!trimmedPost && !selectedFile) return;

    if (trimmedPost && containsProfanity(trimmedPost)) {
      notify.error('This post cannot be posted because it contains profanity.');
      return;
    }

    const formData = new FormData();
    formData.append('content', trimmedPost);
    if (selectedFile) formData.append('attachment', selectedFile); // upload as attachment

    try {
      setIsPosting(true);
      const result = await api.postForm('/posts', formData);
      addPost({ ...result.data, comments: [] });
      setNewPost('');
      clearAttachment();

      if (!isAdmin) {
        notify.info('Your post has been submitted and is pending admin approval.', { title: 'Submitted' });
      } else {
        notify.success('Post created successfully.');
      }
    } catch (err) {
      const backendErrorMsg = err.response?.data?.error?.message || err.message;
      notify.error(`Failed to create post: ${backendErrorMsg}`);
    } finally {
      setIsPosting(false);
    }
  };

  // to handle approving a post with a success notification
  const handleApprovePost = async (postId) => {
    try {
      await approvePost(postId);
      notify.success('Post approved successfully!', { title: 'Approved' });
    } catch (error) {
      notify.error('Failed to approve post. Please try again.');
    }
  };

  // to handle rejecting a post with a confirmation and notification
  const handleRejectPost = (postId) => {
    requestConfirm('Reject Post', 'Are you sure you want to reject and delete this post?', async () => {
      try {
        await deletePost(postId);
        notify.success('Post rejected and removed.', { title: 'Rejected' });
      } catch (error) {
        notify.error('Failed to reject post. Please try again.');
      }
    });
  };

  //  Wrapper for standard post deletion to include notifications
  const handleDeletePost = (postId) => {
    requestConfirm('Delete Post', 'Are you sure you want to delete this post? This cannot be undone.', async () => {
      try {
        await deletePost(postId);
        notify.success('Post deleted successfully.');
      } catch (error) {
        notify.error('Failed to delete post.');
      }
    });
  };

  // Wrapper for comment deletion to include notifications
  const handleDeleteComment = (postId, commentId) => {
    requestConfirm('Delete Comment', 'Are you sure you want to delete this comment?', async () => {
      try {
        await deleteComment(postId, commentId);
        notify.success('Comment deleted successfully.');
      } catch (error) {
        notify.error('Failed to delete comment.');
      }
    });
  };

  const handleAddComment = async (postId) => {
    // we bring the text the user wrote in the comments of that post
    const text = commentTexts[postId];
    // if the comment box is empty stop the operation and not post the comment 
    if (!text?.trim()) return;

    if (containsProfanity(text.trim())) {
      notify.error('This comment cannot be posted because it contains profanity.');
      return;
    }
    
    // Wrapped in try-catch for backend error handling and notifications
    try {
      // call the add comment fun and gove it the post ID which the user will write commemt  in 
      await addComment(postId, {
        authorName: user.name,
        authorAvatar: user.profileImage,
        content: text.trim(),
      });
      // after successfuly post that commemt we empty the commemt box from any text 
      setCommentTexts(prev => ({ ...prev, [postId]: '' }));
      notify.success('Comment added successfully.');
    } catch (error) {
      notify.error('Failed to add comment. Please try again.');
    }
  };

  // fun to handle openning and closing commemts section  
  const toggleComments = (postId) => {
    // if the section is opened close it or if it is closed open it 
    setExpandedComments(prev => ({ ...prev, [postId]: !prev[postId] }));
  };

  // fun to handle editing the post 
  const startEditingPost = (post) => {
    setEditingPostId(post.id);
    // we copy the old post content and put it in the editing box 
    setEditingContent(post.content);
  };

  // fun to cancel editing 
  const cancelEditingPost = () => {
  // we empty the memory from the editing post if and the content the user wrote
    setEditingPostId(null);
    setEditingContent('');
  };

  // fun to save any edits in post 
  const savePostEdit = async (postId) => {
    // take the new text edits and remove any whitespaces 
    const nextContent = editingContent.trim();
    // if user remove all text while editing stop the operation and do not save 
    if (!nextContent) return;

    if (containsProfanity(nextContent)) {
      notify.error('This post cannot be updated because it contains profanity.');
      return;
    }
    
    // Added backend integration try-catch with notifications
    try {
      // if user edit the post send the new text edits to the update post fun 
      await updatePost(postId, { content: nextContent });
      notify.success('Post updated successfully.');
      // after saving close the editing post mode 
      cancelEditingPost();
    } catch (error) {
      notify.error('Failed to update post.');
    }
  };

  // these fun to handle the editing of the comments
  const startEditingComment = (comment) => {
    setEditingCommentId(comment.id);
    setEditingCommentContent(comment.content);
  };
 // we empty the memory from the editing comment if he cancelled and delete the content the user wrote
  const cancelEditingComment = () => {
    setEditingCommentId(null);
    setEditingCommentContent('');
  };

  // fun to save any edits in comments 
  const saveCommentEdit = async (postId, commentId) => {
    // take the new text edits and remove any whitespaces 
    const nextContent = editingCommentContent.trim();
    // if user remove all text while editing stop the operation and do not save 
    if (!nextContent) return;

    if (containsProfanity(nextContent)) {
      notify.error('This comment cannot be updated because it contains profanity.');
      return;
    }
    
    try {
      // if user edit the comment send the new text edits to the update comment fun 
      await updateComment(postId, commentId, { content: nextContent });
      notify.success('Comment updated successfully.');
      // after saving close the editing comment mode 
      cancelEditingComment();
    } catch (error) {
      notify.error('Failed to update comment.');
    }
  };
  
  // start drawing the page
  return (
    <div className="feed-page">
      <div className="page-header">
        <h1>Alumni Feed</h1>
      </div>

      {/* make a card of creating the post  */}
      <div className="create-post-card">
        {/* draw the circle that has the user first name  */}
        <div className="post-avatar">
          {user?.profileImage ? <img src={user.profileImage} alt="Avatar" className="avatar-image" /> : user?.name?.charAt(0)}
        </div>
        {/* this call the fun of the crate post if user sumbit  */}
        <form className="create-post-form" onSubmit={handleCreatePost}>
          <textarea
            placeholder="What's on your mind? Share an update with your alumni network..."
            // to link it with the memory 
            value={newPost}
            // this fun update the post memory while writing 
            onChange={(e) => setNewPost(e.target.value)}
            rows={3}
          />
          {/* the submit button  */}
          <div className="create-post-actions">
          {/* put nusston to attach the image and perview it before post */}
            {selectedFile && (
            <div className="image-preview-container">
              {previewType === 'image' && <img src={selectedImage} alt="Preview" className="image-preview" />}
              {previewType === 'video' && <video src={selectedImage} controls className="image-preview" />}
              <button type="button" className="remove-image-btn" onClick={clearAttachment}>
                <HiXMark />
              </button>
            </div>
          )}
          {/* buttons for Video and Document next to Photo */}
          <div className="create-post-actions" style={{ width: '100%', gap: '8px', display: 'flex', flexWrap: 'wrap' }}>
            <label className="attach-photo-btn">
              <input type="file" accept="image/*" hidden onChange={handleFileChange} />
              <HiPhoto /> Photo
            </label>
            <label className="attach-photo-btn">
              <input type="file" accept="video/*" hidden onChange={handleFileChange} />
              <HiVideoCamera /> Video
            </label>
            
           {/* if the post box is empty diabled the post button */}
            <button type="submit" className="btn btn-primary" style={{ marginLeft: 'auto' }} disabled={isPosting || (!newPost.trim() && !selectedFile)}>
              <HiPaperAirplane /> {isPosting ? 'Posting…' : 'Post'}
            </button>
          </div>
          </div>
        </form>
      </div>

      {/* We changed posts.map to visiblePosts.map so unapproved posts are hidden from the public */}
      <div className="posts-list">
        {loading?.posts ? (
          <LoadingState message="Loading posts…" />
        ) : visiblePosts.length === 0 ? (
          <div className="empty-state">
            <p>No posts yet</p>
          </div>
        ) : visiblePosts.map(post => {
          
          // Safely calculate current user reaction using String comparison
          const currentUserReaction = post.reactions?.find(r => String(r.userId) === String(user?.id))?.type;
          const currentReactionDetails = getReactionDetails(currentUserReaction);

          const reactionCounts = {};
          (post.reactions || []).forEach(r => { reactionCounts[r.type] = (reactionCounts[r.type] || 0) + 1; });
          
          const topReactions = Object.entries(reactionCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(entry => entry[0]);

          const tooltipText = Object.entries(reactionCounts)
            .map(([type, count]) => `${count} ${type}`)
            .join(', ');

          return (
          // display each post on its card , header auther name and post time 
          <div key={post.id} id={`post-${post.id}`} className="post-card" style={post.isApproved === false ? { border: '2px solid #fde68a', position: 'relative' } : {}}>
            
            {/* banner for pending posts */}
            {post.isApproved === false && (
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, background: '#fffbeb', padding: '6px 16px', color: '#d97706', fontSize: '0.85rem', fontWeight: 'bold', borderTopLeftRadius: '14px', borderTopRightRadius: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Pending Admin Approval</span>
                {/* admin only approve & reject buttons */}
                {isAdmin && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => handleApprovePost(post.id)} className="btn btn-sm btn-approve">
                      <HiShieldCheck /> Approve
                    </button>
                    <button onClick={() => handleRejectPost(post.id)} className="btn btn-sm btn-reject">
                      <HiXMark /> Reject
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* adjusted padding if the banner is active so text doesn't overlap */}
            <div className="post-header" style={{ marginTop: post.isApproved === false ? '30px' : '0' }}>
             <div className="post-avatar">
                {post.authorAvatar ? <img src={post.authorAvatar} alt="Avatar" className="avatar-image" /> : post.authorName.charAt(0)}
              </div>
              <div className="post-meta">
                <span className="post-author">
                  {post.authorRole === 'admin' ? (
                    post.authorName
                  ) : post.authorId ? (
                    <Link to={`/profile/${post.authorId}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                      {post.authorName}
                    </Link>
                  ) : (
                    post.authorName
                  )}
                </span>

                {/* to display the alumni faculty under his name */}
                {post.authorFaculty && <span className="post-faculty">{post.authorFaculty}</span>}
                {/* display the time and if the user edit the post write edited at and the time */}
                <span className="post-time">
                  {timeAgo(post.timestamp)} {post.editedAt ? '· Edited' : ''}
                </span>
              </div>
              {/* show controls: author can edit/delete; admin can delete only */}
              {(isAdmin || post.authorId === user?.id) && (
                <div className="post-actions">
                  {!isAdmin && post.authorId === user?.id && (
                    <button className="post-edit" onClick={() => startEditingPost(post)} title="Edit post">
                      <HiPencilSquare />
                    </button>
                  )}
                  <button className="post-delete" onClick={() => handleDeletePost(post.id)} title="Delete post">
                    <HiTrash />
                  </button>
                </div>
              )}
            </div>
            
            {/* post text container */}
            <div className="post-content">
              {/* check if it is the post that the user edit  */}
              {editingPostId === post.id ? (
                // if yes draw the edit UI 
                <div className="edit-post-form">
                  <textarea
                    rows={4}
                    // link it to edit memory 
                    value={editingContent}
                    // update the memory while editing 
                    onChange={(e) => setEditingContent(e.target.value)}
                  />
                  {/* save edit button */}
                  <div className="edit-post-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      // when user click on it is send the edit to the memory to save with the post ID
                      onClick={() => savePostEdit(post.id)}
                      // if user delete the whole text the button is disabled 
                      disabled={!editingContent.trim()}
                    >
                      <HiCheck /> Save
                    </button>
                    {/* cancel edit button  */}
                    <button
                      type="button"
                      className="btn btn-secondary"
                      // when user click on it, it calls the cancel fun 
                      onClick={cancelEditingPost}
                    >
                      <HiXMark /> Cancel
                    </button>
                  </div>
                </div>
                // if user is not in editing mode 
              ) : (
                // the system cut the post content and put it in new line to save the spaces and lines
                post.content.split('\n').map((line, i) => (
                  // draw the line as paragraph 
                  <p key={i}>{line}</p>
                ))
              )}
              
              {/* draw the image or video or document */}
              {post.attachmentType === 'image' && post.attachmentUrl && (
                <img src={post.attachmentUrl} alt="Post content" className="post-attached-image" />
              )}
              {post.attachmentType === 'video' && post.attachmentUrl && (
                <video src={post.attachmentUrl} controls className="post-attached-video" />
              )}
              {/* Backward compatibility for old posts with just image */}
              {!post.attachmentType && post.image && (
                <img src={post.image} alt="Post content" className="post-attached-image" />
              )}
            </div>

            {/* The comments section will ONLY appear if the post is approved! */}
            {post.isApproved !== false && (
              <>
                {/* reactions & comments counter  */}
                <div className="post-stats-row">
                  {/* Clickable Reactions Summary to open Modal */}
                  <div 
                    className="reactions-summary" 
                    title={tooltipText} 
                    onClick={() => post.reactions?.length > 0 && setReactionModal({ isOpen: true, reactions: post.reactions })}
                  >
                    {topReactions.length > 0 ? (
                      <>
                        <div className="reaction-icons-stack">
                          {topReactions.map((type, idx) => {
                            const { icon, color } = getReactionDetails(type);
                            return <span key={type} className="stack-icon" style={{ color: color, zIndex: 3 - idx }}>{icon}</span>
                          })}
                        </div>
                        <span className="reactions-count" style={{ marginLeft: '4px' }}>{post.reactions?.length || 0}</span>
                      </>
                    ) : (
                      <span className="reactions-count">0 Reactions</span>
                    )}
                  </div>
                  {/* button to make comments appear or hide  */}
                  <div className="comments-summary" onClick={() => toggleComments(post.id)}>
                    {post.comments?.length || 0} Comment{(post.comments?.length !== 1) ? 's' : ''}
                  </div>
                </div>

                {/* reaction hover menu */}
                <div className="post-footer">
                  <div className="reaction-action-container">
                    <button 
                      className={`action-btn-main ${currentUserReaction ? 'reacted' : ''}`}
                      style={currentUserReaction ? { color: currentReactionDetails.color } : {}}
                      onClick={() => toggleReaction(post.id, currentUserReaction || 'like')}
                    >
                      {currentReactionDetails.icon} {currentUserReaction ? currentReactionDetails.label : 'Like'}
                    </button>
                    
                    {/* Hover Popup for different reactions */}
                    <div className="reactions-popup">
                      {['like', 'celebrate', 'support', 'insightful'].map(type => {
                        const { icon, color, label } = getReactionDetails(type);
                        return (
                          <button 
                            key={type} 
                            className="popup-react-btn"
                            style={{ '--hover-color': color }}
                            onClick={() => toggleReaction(post.id, type)}
                            title={label}
                          >
                            {icon}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <button className="action-btn-main" onClick={() => toggleComments(post.id)}>
                    <HiChatBubbleLeft /> Comment
                  </button>
                </div>

                  {/* if the user click to open the comments or if there are commemts */}
                {(expandedComments[post.id]) && (
                  // build the container of commemts
                  <div className="comments-section">
                    {/* make a map to draw each comment and each comment will be in his container */}
                    {post.comments.map(comment => (
                      <div key={comment.id} className="comment">
                        <div className="comment-avatar">
                          {comment.authorAvatar ? <img src={comment.authorAvatar} alt="Avatar" className="avatar-image" /> : comment.authorName.charAt(0)}
                        </div>
                        <div className="comment-body">
                          <div className="comment-header">
                            <div className="comment-header-info">
                              {/* Admin names in comments are not clickable */}
                              <span className="comment-author">
                               {comment.authorRole === 'admin' ? (
                                  comment.authorName
                                ) : comment.authorId || comment.userId ? (
                                  <Link to={`/profile/${comment.authorId || comment.userId}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                                    {comment.authorName}
                                  </Link>
                                ) : (
                                  comment.authorName
                                )}
                              </span>

                              {/* to put the time on the comment  */}
                              <span className="comment-time">{timeAgo(comment.timestamp)}</span>
                            </div>
                            {/* controls: author can edit/delete; admin can delete only */}
                            {(isAdmin || comment.authorName === user?.name) && (
                              <div className="comment-actions">
                                {!isAdmin && comment.authorName === user?.name && (
                                  <button className="comment-edit-btn" onClick={() => startEditingComment(comment)} title="Edit comment">
                                    <HiPencilSquare />
                                  </button>
                                )}
                               <button className="comment-delete-btn" onClick={() => handleDeleteComment(post.id, comment.id)} title="Delete comment">
                                  <HiTrash />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* when yser edit display the text box wuth same old ecomment text to enable user to edit it  */}
                          {editingCommentId === comment.id ? (
                            <div className="edit-comment-form">
                              <input
                                type="text"
                                value={editingCommentContent}
                                onChange={(e) => setEditingCommentContent(e.target.value)}
                                // when user press Enter on is keyboard the comment is saved
                                onKeyDown={(e) => e.key === 'Enter' && saveCommentEdit(post.id, comment.id)}
                                autoFocus
                              />
                              {/* the save and cancel buttons  */}
                              <div className="edit-comment-actions">
                                <button className="btn btn-sm" onClick={() => saveCommentEdit(post.id, comment.id)}>
                                  Save
                                </button>
                                <button className="btn btn-secondary btn-sm" onClick={cancelEditingComment}>
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="comment-text">{comment.content}</p>
                          )}
                        </div>
                      </div>
                    ))}

                  {/* container to enabe adding a commemt below the comments */}
                    <div className="add-comment">
                     <div className="comment-avatar">
                        {user?.profileImage ? <img src={user.profileImage} alt="Avatar" className="avatar-image" /> : user?.name?.charAt(0)}
                      </div>
                      {/* the Text box of the commemnt */}
                      <input
                        type="text"
                        placeholder="Write your comment here..."
                        // link it with comments memory and post id
                        value={commentTexts[post.id] || ''}
                        // update the memory when writing 
                        onChange={(e) => setCommentTexts(prev => ({ ...prev, [post.id]: e.target.value }))}
                        // if user click Enter on his keynoard the comment is posted
                        onKeyDown={(e) => e.key === 'Enter' && handleAddComment(post.id)}
                      />
                      <button
                      // sumbit comment button 
                        className="btn btn-sm"
                        // when click on it, it calss the fun of add comment
                        onClick={() => handleAddComment(post.id)}
                        // if the comment text box is empty  disable the submit button 
                        disabled={!commentTexts[post.id]?.trim()}
                      >
                        Submit
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )})}
      </div>

      {/* the confimation popup message */}
      {confirmDialog.isOpen && createPortal (
        <div className="confirm-overlay">
          <div className="confirm-box">
            <h3>{confirmDialog.title}</h3>
            <p>{confirmDialog.message}</p>
            <div className="confirm-actions">
              <button className="btn btn-secondary" onClick={closeConfirm}>Cancel</button>
              <button className="btn btn-danger" onClick={() => { confirmDialog.onConfirm(); closeConfirm(); }}>
                Delete
              </button>
            </div>
          </div>
        </div>,
        document.body 
      )}

      {/* reactions list  */}
      {reactionModal.isOpen && createPortal (
        <div className="confirm-overlay" onClick={() => setReactionModal({ isOpen: false, reactions: [] })}>
          <div className="confirm-box reaction-modal-box" onClick={e => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#1c1e21' }}>Reactions</h3>
              <button onClick={() => setReactionModal({ isOpen: false, reactions: [] })} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#65676b' }}>
                <HiXMark />
              </button>
            </div>
            <div style={{ maxHeight: '400px', overflowY: 'auto', padding: '10px 0' }}>
              {reactionModal.reactions.map((r, i) => {
                const { icon, color } = getReactionDetails(r.type);
                return (
                  <div key={i} className="reaction-list-item">
                     <div className="reaction-list-avatar-wrapper">
                       <div className="comment-avatar" style={{ width: '40px', height: '40px' }}>
                         {r.avatar ? <img src={r.avatar} alt="avatar" className="avatar-image" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} /> : r.name?.charAt(0) || 'A'}
                       </div>
                       <div className="reaction-list-icon" style={{ color: color }}>
                         {icon}
                       </div>
                     </div>
                     {/* Admin names in reactions list are not clickable */}
                     <span style={{ fontWeight: '600', color: '#050505', fontSize: '0.95rem' }}>
                      {r.role === 'admin' ? (
                        r.name
                      ) : (
                        <Link to={`/profile/${r.userId}`} style={{ textDecoration: 'none', color: 'inherit' }} onClick={() => setReactionModal({ isOpen: false, reactions: [] })}>
                          {r.name}
                        </Link>
                      )}
                     </span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}