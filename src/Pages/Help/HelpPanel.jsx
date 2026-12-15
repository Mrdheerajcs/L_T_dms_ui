import React, { useState, useRef } from "react";
import { useHelp } from "./HelpProvider";
import { saveHelpFeedback } from "../../context-help/helpApi";

const HelpPanel = () => {

  const {
    isOpen,
    setIsOpen,
    helpData,
    loading,
    error,
    pageKey,
    currentPath
  } = useHelp();

  const [selectedTopic, setSelectedTopic] = useState(null);
  const [rating, setRating] = useState("GOOD");
  const [comment, setComment] = useState("");
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackError, setFeedbackError] = useState("");

  const feedbackSectionRef = useRef(null);

  if (!isOpen) return null;

  // Reset all feedback state
  const resetFeedbackState = () => {
    setSelectedTopic(null);
    setRating("GOOD");
    setComment("");
    setFeedbackMessage("");
    setFeedbackError("");
  };

  // When user clicks "Give Feedback" on a topic
  const handleGiveFeedback = (topicId) => {
    setSelectedTopic(topicId);
    setRating("GOOD");
    setComment("");
    setFeedbackMessage("");
    setFeedbackError("");

    // Auto-scroll to feedback form
    setTimeout(() => {
      feedbackSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }, 100);
  };

  // Submit feedback (works for both topic + general)
  const handleFeedback = async () => {

    // Debug log (remove in production if you want)
    console.log("DEBUG → selectedTopic:", selectedTopic, "pageKey:", pageKey);

    setFeedbackLoading(true);
    setFeedbackMessage("");
    setFeedbackError("");

    try {

      await saveHelpFeedback({
        pageKey,
        topicId: selectedTopic,   // null → general feedback, number → topic feedback
        rating,
        comment
      });

      setFeedbackMessage("Feedback submitted successfully!");

      // Reset form values but keep panel open
      setComment("");
      setRating("GOOD");
      setSelectedTopic(null);

    } catch (err) {

      setFeedbackError(
        err.response?.data?.message ||
        "Unable to submit feedback."
      );

    } finally {

      setFeedbackLoading(false);
    }
  };

  const topics = helpData?.topics || [];
  const tourSteps = helpData?.tourSteps || [];

  return (

    <div style={styles.overlay}>

      <div style={styles.panel}>

        {/* HEADER */}
        <div style={styles.header}>
          <div>
            <h2 style={styles.heading}>
              {helpData?.pageTitle || "Help Center"}
            </h2>
            <small style={styles.muted}>{pageKey}</small>
          </div>

          <button
            onClick={() => setIsOpen(false)}
            style={styles.closeButton}
            aria-label="Close help"
          >
            ✕
          </button>
        </div>

        <div style={styles.body}>

          <p style={styles.muted}>Current page: {currentPath}</p>

          {/* LOADING */}
          {loading && <p>Loading help content...</p>}

          {/* ERROR */}
          {error && <p style={styles.error}>{error}</p>}

          {/* HELP CONTENT */}
          {!loading && helpData && (
            <>

              <p style={styles.description}>{helpData.description}</p>

              {/* HELP TOPICS */}
              <h3>Help Topics</h3>

              {topics.length > 0 ? (
                topics.map(topic => (
                  <details key={topic.id} style={styles.topic}>
                    <summary style={styles.summary}>{topic.title}</summary>

                    <div style={styles.topicContent}>
                      <p>{topic.content}</p>

                      <small style={styles.muted}>
                        Category: {topic.category || "General"}
                      </small>

                      {/* Active highlight on selected topic */}
                      <button
                        style={{
                          ...styles.feedbackButton,
                          ...(selectedTopic === topic.id
                            ? styles.feedbackButtonActive
                            : {})
                        }}
                        onClick={() => handleGiveFeedback(topic.id)}
                      >
                        {selectedTopic === topic.id
                          ? "✓ Feedback for this topic (scroll down)"
                          : "Give Feedback"}
                      </button>
                    </div>
                  </details>
                ))
              ) : (
                <p>No help topics available.</p>
              )}

              {/* TOUR STEPS (optional) */}
              {tourSteps.length > 0 && (
                <div style={styles.tourSection}>
                  <h3>Page Guide / Tour Steps</h3>

                  {tourSteps.map((step, index) => (
                    <div
                      key={`${step.stepOrder}-${index}`}
                      style={styles.tourStep}
                    >
                      <strong>Step {step.stepOrder}</strong>
                      <h4>{step.title}</h4>
                      <p>{step.description}</p>
                      <small style={styles.muted}>
                        Target: {step.targetSelector}
                      </small>
                    </div>
                  ))}
                </div>
              )}

              {/* FEEDBACK FORM — single form, context-aware */}
              <div
                ref={feedbackSectionRef}
                style={styles.feedbackSection}
              >
                <div style={styles.feedbackHeaderRow}>
                  <h3 style={{ margin: 0 }}>
                    {selectedTopic
                      ? "Topic Feedback"
                      : "General Page Feedback"}
                  </h3>

                  {selectedTopic && (
                    <button
                      onClick={resetFeedbackState}
                      style={styles.clearButton}
                      type="button"
                    >
                      Clear ✕
                    </button>
                  )}
                </div>

                {selectedTopic && (
                  <p style={styles.selectedTopicInfo}>
                    Feedback for topic ID: <strong>{selectedTopic}</strong>
                  </p>
                )}

                <label>How was this help content?</label>

                <select
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  style={styles.input}
                >
                  <option value="GOOD">Good</option>
                  <option value="AVERAGE">Average</option>
                  <option value="BAD">Bad</option>
                </select>

                <textarea
                  placeholder="Write your feedback..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  style={styles.textarea}
                />

                <button
                  onClick={handleFeedback}
                  disabled={feedbackLoading}
                  style={styles.submitButton}
                >
                  {feedbackLoading ? "Submitting..." : "Submit Feedback"}
                </button>

                {feedbackMessage && (
                  <p style={styles.success}>{feedbackMessage}</p>
                )}

                {feedbackError && (
                  <p style={styles.error}>{feedbackError}</p>
                )}
              </div>

            </>
          )}

        </div>

      </div>

    </div>
  );
};

const styles = {

  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.3)",
    zIndex: 10000
  },

  panel: {
    position: "absolute",
    right: 0,
    top: 0,
    width: "420px",
    maxWidth: "100%",
    height: "100%",
    background: "#fff",
    display: "flex",
    flexDirection: "column",
    boxSizing: "border-box",
    boxShadow: "-3px 0 15px rgba(0,0,0,0.1)"
  },

  header: {
    padding: "20px",
    borderBottom: "1px solid #ddd",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  },

  heading: {
    margin: 0,
    fontSize: "22px"
  },

  closeButton: {
    border: "none",
    background: "transparent",
    fontSize: "22px",
    cursor: "pointer"
  },

  body: {
    padding: "20px",
    overflowY: "auto",
    flex: 1
  },

  muted: {
    color: "#777",
    fontSize: "12px"
  },

  description: {
    lineHeight: 1.6
  },

  topic: {
    padding: "12px 0",
    borderBottom: "1px solid #ddd"
  },

  summary: {
    cursor: "pointer",
    fontWeight: 600
  },

  topicContent: {
    paddingTop: "10px",
    lineHeight: 1.6
  },

  feedbackButton: {
    padding: "7px 12px",
    background: "#eef2ff",
    color: "#3730a3",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
    marginTop: "10px"
  },

  feedbackButtonActive: {
    background: "#2563eb",
    color: "#fff",
    fontWeight: 600
  },

  tourSection: {
    marginTop: "25px"
  },

  tourStep: {
    padding: "12px",
    marginBottom: "10px",
    background: "#f5f7fa",
    borderRadius: "6px"
  },

  feedbackSection: {
    marginTop: "25px",
    padding: "15px",
    background: "#f8f9fa",
    borderRadius: "8px",
    border: "1px solid #e5e7eb"
  },

  feedbackHeaderRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "10px"
  },

  selectedTopicInfo: {
    fontSize: "12px",
    color: "#3730a3",
    background: "#eef2ff",
    padding: "6px 10px",
    borderRadius: "4px",
    margin: "0 0 10px 0"
  },

  clearButton: {
    border: "none",
    background: "#fee2e2",
    color: "#991b1b",
    padding: "4px 10px",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "12px"
  },

  input: {
    display: "block",
    width: "100%",
    padding: "10px",
    marginTop: "10px",
    marginBottom: "12px",
    boxSizing: "border-box"
  },

  textarea: {
    width: "100%",
    minHeight: "90px",
    padding: "10px",
    boxSizing: "border-box",
    resize: "vertical"
  },

  submitButton: {
    width: "100%",
    padding: "11px",
    marginTop: "12px",
    background: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer"
  },

  success: {
    color: "green"
  },

  error: {
    color: "red"
  }

};

export default HelpPanel;