// src/components/Login.jsx
import React, { useState } from "react";
import './Login.css';
import axios from "axios";

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
 const [loading, setLoading] = useState(false);
 const handleLogin = async () => {
    if (!email || !password) {
        setMessage("Veuillez remplir tous les champs");
        return;
    }

        setLoading(true);
        setMessage("");


    try {
        // CORRECTION: Utilisez la bonne URL
        const res = await axios.post(
            "http://localhost:8080/api/enseignants/login", // ← CORRIGÉ
            { email, password }
        );
        
        console.log("Réponse du serveur:", res.data);
        
        if (res.data.success) {
            setMessage("Connexion réussie !");
       console.log("Enseignant:", res.data.enseignant);
            const enseignantData = {
                id: res.data.enseignant.id,
                nom: res.data.enseignant.nom,
                prenom: res.data.enseignant.prenom,
                email: res.data.enseignant.email
            };
               localStorage.setItem('enseignant', JSON.stringify(res.data.enseignant));
                 let matieres = [];
            if (res.data.enseignant.matieres && Array.isArray(res.data.enseignant.matieres)) {
                matieres = res.data.enseignant.matieres;
                console.log("Matières depuis enseignant.matieres:", matieres);
            } else if (res.data.matieres && Array.isArray(res.data.matieres)) {
                matieres = res.data.matieres;
                console.log("Matières depuis res.data.matieres:", matieres);
            }
            
            if (matieres.length > 0) {
                localStorage.setItem('matieresEnseignant', JSON.stringify(matieres));
                console.log(`✅ ${matieres.length} matières stockées`);
            } else {
                console.log("⚠️ Aucune matière trouvée dans la réponse");
            }
            
            setMessage("Connexion réussie ! Redirection...");
            
            // Redirection vers le dashboard
            setTimeout(() => {
                window.location.href = "/dashboard";
            }, 1000);
        } else {
            setMessage(res.data.message || "Erreur de connexion");
        }
    } catch (err) {
        console.error("Erreur :", err);
        
        // Messages d'erreur améliorés
        if (err.code === 'ERR_NETWORK') {
            setMessage("❌ Serveur non démarré. Démarrez Spring Boot sur le port 8080.");
        } else if (err.response && err.response.status === 401) {
            setMessage("Email ou mot de passe incorrect");
        } else if (err.response && err.response.data) {
            setMessage(err.response.data.message || "Erreur de connexion");
        } else {
            setMessage("Erreur de connexion au serveur");
        }
    }
};

  return (
    <div className="container">
      
  
  <img 
    src="/assets/fseg.png"   
    alt="Connexion Enseignant"
    className="login-image"
  />
      <div className="header">
        <div className="text">Connexion Enseignant</div>
    
      </div>

      <div className="inputs">
        <div className="input">
            <img src="/assets/envelope1.png" className="input-img" alt="email"/>
          <input 
            type="email" 
            placeholder="Email"  
            value={email} 
            onChange={(e) => setEmail(e.target.value)}  
          />
        </div>

        <div className="input">
           <img src="/assets/lock1.png" className="input-img" alt="mot de passe"/>
          <input 
            type="password" 
            placeholder="Mot de passe"  
            value={password} 
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
      </div>

      {message && (
        <div className={`message ${message.includes("réussie") ? "success" : "error"}`}>
          {message}
        </div>
      )}

      <div className="submit-container">
        <div className="submit" onClick={handleLogin}>
          Se connecter
        </div>
      </div>
    </div>
  );
};

export default Login;