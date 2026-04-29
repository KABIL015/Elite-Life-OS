# Elite Life OS ⚡
> **The Ultimate High-Performance Dashboard for Personal Growth & Automation**

Elite Life OS is a premium, specialized Progressive Web App (PWA) designed to bridge the gap between physical health, linguistic mastery, and digital productivity. Built with a "Glassmorphism" aesthetic and high-performance Vanilla JS logic, it serves as a personalized command center.

---

## 🏗️ Core Architecture & Modules

### 🏊 Swimming & Body Correction
*   **Technique Mastery**: Detailed breakdown of swimming phases (Water Comfort, Streamline, Freestyle Arms, etc.) with integrated video references and pressure-load tracking.
*   **Posture Correction**: Interactive posture maps with visual issue labeling and exercise logging for recovery (focused on Post-Varicocele surgery safety and overall symmetry).

### 🇩🇪 German B2 (Spektrum Deutsch)
*   **Structured Progression**: 12-week intensive tracker for *Spektrum Deutsch B2* chapters.
*   **Dual-Focus Learning**: Automated page-splitting for reading/grammar and dedicated "Sprechen" (Speaking) prompts for Mondays and Thursdays.

### 🧠 AI Subsystem (Gemini 2.5 Flash)
*   **Context-Aware Chat**: An integrated AI assistant that knows your goals, current progress, and health constraints.
*   **Egyptian Persona**: The AI communicates in a natural, direct Egyptian dialect (Persona: Abdalrahman's صريح friend).
*   **Multi-Provider Support**: Built-in support for Google Gemini (Free tier) and Groq (High-speed Llama 3) fallback.

---

## 🤖 Advanced Automation

### 📡 Telegram Bot Ecosystem
The project includes a serverless Cloudflare Worker that connects your dashboard to Telegram:
*   **Real-time Interaction**: Check your daily tasks or log completions via chat.
*   **Weekly AI Analysis**: Every Friday, the bot analyzes your performance data and generates a motivational summary with 3 actionable tips for the next week.
*   **Streak Protection**: Automatic alerts if you fall behind your schedule for more than 3 days.

### ☁️ Cloud Synchronization
*   **Zero-Database Management**: Uses Supabase for high-speed state snapshots.
*   **Cross-Device Continuity**: Seamlessly transition from desktop to mobile with encrypted sync-keys.
*   **Offline-First (PWA)**: Full Service Worker implementation ensures the OS works even in poor network conditions (e.g., at the gym or pool).

---

## 🛠️ Technical Stack

*   **Frontend**: Vanilla JavaScript (ES6+), HTML5, Modern CSS (Custom Glassmorphism engine).
*   **Database/Auth**: Supabase.
*   **Serverless**: Cloudflare Pages (Hosting) & Cloudflare Workers (Bot).
*   **AI Engines**: Google Gemini 2.5 Flash, Groq (Llama 3.3 70B).

---

## 🚀 How to Setup

1.  **Deploy**: Already optimized for Cloudflare Pages.
2.  **SQL Setup**: Run the script in `supabase/schema.sql` in your Supabase SQL Editor.
3.  **Bot Setup**:
    *   Set `BOT_TOKEN` and `GEMINI_API_KEY` in your Cloudflare Worker environment.
    *   Set your Telegram `CHAT_ID` in the application accounts settings.

## 📄 License
Custom built for **Abdalrahman (Evil)**. Designed for Mechatronics precision and professional life management.
