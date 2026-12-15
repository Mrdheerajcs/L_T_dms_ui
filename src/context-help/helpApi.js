
import apiClient from "../API/apiClient";

// GET: Fetch page-wise help content
export const getPageHelp = async (pageKey) => {
    try {
        const response = await apiClient.get(
            `/api/help/${encodeURIComponent(pageKey)}`,
            {
                headers: {
                    Accept: "application/json"
                }
            }
        );

        return response.data;

    } catch (error) {
        console.error("Help API Error:", error);
        throw error;
    }
};


// POST: Submit help feedback
export const saveHelpFeedback = async (feedback) => {
    try {
        const response = await apiClient.post(
            "/api/help/feedback",
            feedback,
            {
                headers: {
                    "Content-Type": "application/json",
                    Accept: "text/plain"
                }
            }
        );

        return response.data;

    } catch (error) {
        console.error("Help Feedback API Error:", error);
        throw error;
    }
};
