import axios from "axios";

const API_URL = "http://localhost:8080/api/enseignants"; 

export const authService = {
  login: async (email, password) => {
    try {
      const response = await axios.post(`${API_URL}/login`, { email, password });
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: "Erreur de connexion" };
    }
  },

  register: async (enseignantData) => {
    try {
      const response = await axios.post(`${API_URL}/register`, enseignantData);
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: "Erreur d'inscription" };
    }
  },

  getAllEnseignants: async () => {
    try {
      const response = await axios.get(API_URL);
      return response.data;
    } catch (error) {
      throw error.response?.data || { message: "Erreur de récupération" };
    }
  }
};