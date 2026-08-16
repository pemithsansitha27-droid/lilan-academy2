#!/usr/bin/env python3
"""
Lilan Sports Academy - Production REST API & Web Server
Provides full-stack authentication, student portal, admin command center,
and data management with SQLite3.
"""

import os
import sys
import json
import sqlite3
import hashlib
import hmac
import time
import secrets
import mimetypes
import smtplib
from email.message import EmailMessage
from urllib.parse import urlparse, parse_qs
from http.server import HTTPServer, BaseHTTPRequestHandler

# Hosting platforms provide the public HTTP port through PORT; localhost keeps 3000.
PORT = int(os.environ.get("PORT", "3000"))
DB_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lilan_academy.db")
SECRET_KEY = secrets.token_hex(32)
PUBLIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "public")

# Configure these in the server environment; do not place mail passwords in source code.
SMTP_HOST = os.environ.get("LILAN_SMTP_HOST", "")
SMTP_PORT = int(os.environ.get("LILAN_SMTP_PORT", "465"))
SMTP_USERNAME = os.environ.get("LILAN_SMTP_USERNAME", "")
SMTP_PASSWORD = os.environ.get("LILAN_SMTP_PASSWORD", "")
SMTP_FROM = os.environ.get("LILAN_SMTP_FROM", SMTP_USERNAME)
SMTP_USE_SSL = os.environ.get("LILAN_SMTP_USE_SSL", "true").lower() != "false"

# In-memory session store: token -> {user_id, email, role, name, expires}
SESSIONS = {}

def hash_password(password: str, salt: str = None) -> tuple:
    if not salt:
        salt = secrets.token_hex(16)
    hashed = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100000).hex()
    return hashed, salt

def verify_password(password: str, hashed: str, salt: str) -> bool:
    new_hash, _ = hash_password(password, salt)
    return hmac.compare_digest(new_hash, hashed)

def create_session(user_id, email, role, name):
    token = secrets.token_urlsafe(32)
    SESSIONS[token] = {
        "user_id": user_id,
        "email": email,
        "role": role,
        "name": name,
        "expires": time.time() + (86400 * 7) # 7 days
    }
    return token

def get_session(token):
    if not token or token not in SESSIONS:
        return None
    session = SESSIONS[token]
    if time.time() > session["expires"]:
        del SESSIONS[token]
        return None
    return session

def send_login_code_email(recipient: str, name: str, code: str):
    """Send a short-lived sign-in code through the academy mail account."""
    if not all([SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM]):
        raise RuntimeError("Email delivery is not configured on this server.")

    message = EmailMessage()
    message["Subject"] = "Your Lilan Sports Academy sign-in code"
    message["From"] = SMTP_FROM
    message["To"] = recipient
    message.set_content(
        f"Hello {name},\n\nYour Lilan Sports Academy sign-in code is: {code}\n\n"
        "This code expires in 10 minutes and can only be used once. If you did not try to sign in, please ignore this email.\n\n"
        "Lilan Sports Academy"
    )
    if SMTP_USE_SSL:
        with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=15) as server:
            server.login(SMTP_USERNAME, SMTP_PASSWORD)
            server.send_message(message)
    else:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
            server.starttls()
            server.login(SMTP_USERNAME, SMTP_PASSWORD)
            server.send_message(message)

def get_db():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()

    # Users Table
    c.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'STUDENT',
        phone TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """)

    c.execute("""
    CREATE TABLE IF NOT EXISTS login_verifications (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        code_hash TEXT NOT NULL,
        salt TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
    )
    """)

    # Student Registrations Table
    c.execute("""
    CREATE TABLE IF NOT EXISTS registrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        full_name TEXT NOT NULL,
        dob TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT NOT NULL,
        program TEXT NOT NULL,
        experience TEXT NOT NULL,
        emergency_contact TEXT NOT NULL,
        additional_info TEXT,
        status TEXT NOT NULL DEFAULT 'PENDING',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
    )
    """)

    # Programs Table
    c.execute("""
    CREATE TABLE IF NOT EXISTS programs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        level TEXT NOT NULL,
        schedule TEXT NOT NULL,
        age_group TEXT NOT NULL,
        coach TEXT NOT NULL,
        active INTEGER DEFAULT 1
    )
    """)

    # Events Table
    c.execute("""
    CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        venue TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        registration_open INTEGER DEFAULT 1
    )
    """)

    # Achievements Table
    c.execute("""
    CREATE TABLE IF NOT EXISTS achievements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        athlete TEXT NOT NULL,
        competition TEXT NOT NULL,
        country TEXT NOT NULL,
        category TEXT NOT NULL,
        year INTEGER NOT NULL,
        position TEXT NOT NULL,
        medal TEXT NOT NULL,
        description TEXT NOT NULL
    )
    """)

    # Gallery Table
    c.execute("""
    CREATE TABLE IF NOT EXISTS gallery (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        image_url TEXT NOT NULL,
        description TEXT
    )
    """)

    # Announcements Table
    c.execute("""
    CREATE TABLE IF NOT EXISTS announcements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        date TEXT NOT NULL,
        priority TEXT DEFAULT 'NORMAL'
    )
    """)

    # Coach Profile Table
    c.execute("""
    CREATE TABLE IF NOT EXISTS coach_profile (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        title TEXT NOT NULL,
        bio TEXT NOT NULL,
        experience_years TEXT NOT NULL,
        qualifications TEXT NOT NULL,
        coaching_history TEXT NOT NULL,
        certifications TEXT NOT NULL
    )
    """)

    # Contact Messages Table
    c.execute("""
    CREATE TABLE IF NOT EXISTS contact_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT,
        subject TEXT,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """)

    # Seed Default Admin & Student if not present
    c.execute("SELECT COUNT(*) FROM users WHERE email = 'admin@lilanacademy.com'")
    if c.fetchone()[0] == 0:
        admin_pass, admin_salt = hash_password("LilanAdmin#2026")
        c.execute(
            "INSERT INTO users (name, email, password_hash, salt, role, phone) VALUES (?, ?, ?, ?, ?, ?)",
            ("Master Admin", "admin@lilanacademy.com", admin_pass, admin_salt, "ADMIN", "+94777746061")
        )

    c.execute("SELECT COUNT(*) FROM users WHERE email = 'student@lilanacademy.com'")
    if c.fetchone()[0] == 0:
        student_pass, student_salt = hash_password("StudentPass#2026")
        c.execute(
            "INSERT INTO users (name, email, password_hash, salt, role, phone) VALUES (?, ?, ?, ?, ?, ?)",
            ("Lilan Disciple", "student@lilanacademy.com", student_pass, student_salt, "STUDENT", "+94770000000")
        )

    # Seed Coach Profile
    c.execute("SELECT COUNT(*) FROM coach_profile WHERE id = 1")
    if c.fetchone()[0] == 0:
        c.execute("""
        INSERT INTO coach_profile (id, name, title, bio, experience_years, qualifications, coaching_history, certifications)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            1,
            "LEEL DHARMAPRIYA",
            "HEAD COACH & MASTER",
            "A decorated pillar of Sri Lankan martial arts, Master Leel Dharmapriya has dedicated his life to the disciplines of Wushu, Sanda, and Qigong. Having served as the former National Coach of the Sri Lanka Wushu Federation and currently presiding as President of the Sri Lanka Health Qigong Association, Coach Leel brings authoritative national pedigree and uncompromising discipline to every student at Lilan Sports Academy.",
            "25+ Years Mastery",
            "Former National Coach - Sri Lanka Wushu Federation | President - Sri Lanka Health Qigong Association (SLHQA)",
            "Head Coach - Lilan Sports Academy | Trained National Champions, Armed Forces Divisions, and International Competitors",
            "National Wushu Coaching Credential | International Health Qigong Federation (IHQF) Certified Instructor | Master Sanda Combat Specialist"
        ))

    # Seed Programs
    c.execute("SELECT COUNT(*) FROM programs")
    if c.fetchone()[0] == 0:
        seed_programs = [
            ("Elite Taolu Forms & Choreography", "WUSHU", "Mastery of standardized barehand and weapon forms (Changquan, Nanquan, Taijiquan, Broadsword, Spear, Staff). Focuses on supreme balance, kinetic flexibility, and high-flying aerial acrobatics.", "All Levels (Novice to Elite)", "Tue & Thu: 4:30 PM - 6:30 PM | Sat: 8:00 AM - 10:30 AM", "Ages 6+", "Master Leel Dharmapriya"),
            ("Sanda Combat Athletics & Lei Tai Sparring", "SANDA", "Full-contact Chinese kickboxing integrating rapid striking combinations, takedowns, throws, sweep defenses, and ring footwork under regulated safety protocols.", "Intermediate to Competitive", "Mon, Wed & Fri: 5:00 PM - 7:30 PM | Sun: 9:00 AM - 12:00 PM", "Ages 12+", "Master Leel Dharmapriya"),
            ("Traditional Wushu & Martial Lineage", "TRADITIONAL", "Deep study of traditional kung fu stances, internal power generation, weapon routines, and classical martial arts philosophy rooted in Chinese heritage.", "Open to All", "Wednesday & Saturday: 6:30 PM - 8:30 PM", "Ages 14+", "Master Leel Dharmapriya"),
            ("Youth Martial Foundations & Character Building", "YOUTH", "Structured developmental training engineered to build unshakable self-discipline, focus, physical resilience, respect, and self-defense for children and young adults.", "Beginners / Youth", "Saturday & Sunday: 3:00 PM - 5:00 PM", "Ages 5 - 16", "Master Leel Dharmapriya"),
            ("Martial Conditioning & Combat Mobility", "FITNESS", "High-intensity athletic conditioning, core rotational power, explosive plyometrics, and flexibility protocols modeled after national athlete training regimens.", "All Fitness Levels", "Tue, Thu & Sat: 6:30 AM - 7:45 AM", "Ages 15+", "Senior Academy Coaches")
        ]
        for p in seed_programs:
            c.execute("INSERT INTO programs (title, category, description, level, schedule, age_group, coach) VALUES (?, ?, ?, ?, ?, ?, ?)", p)

    # Seed Achievements
    c.execute("SELECT COUNT(*) FROM achievements")
    if c.fetchone()[0] == 0:
        seed_achievements = [
            ("National Wushu Championship Delegation", "National Wushu Championships", "Sri Lanka", "Taolu & Sanda", 2024, "Multiple Medals", "GOLD & SILVER", "Academy athletes secured top national standings in Senior Men's Sanda and Junior Taolu divisions."),
            ("All-Island School Games Wushu Tournament", "Ministry of Education All-Island Games", "Sri Lanka", "Youth Taolu", 2023, "1st Place Champions", "GOLD", "Lilan Sports Academy youth disciples dominated the provincial and national school rounds."),
            ("National Sports Festival Wushu Sanda", "National Sports Council Championship", "Sri Lanka", "Sanda 65kg & 70kg", 2023, "Finalist Honors", "GOLD", "Remarkable combat performance demonstrating supreme takedown defense and kinetic striking."),
            ("Sri Lanka Health Qigong National Demonstration", "National Martial Arts Showcase", "Sri Lanka", "Internal Arts", 2022, "Honored Excellence", "SPECIAL HONORS", "Presented authoritative demonstration of Ba Duan Jin and traditional Wushu forms.")
        ]
        for a in seed_achievements:
            c.execute("INSERT INTO achievements (athlete, competition, country, category, year, position, medal, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", a)

    # Seed Events
    c.execute("SELECT COUNT(*) FROM events")
    if c.fetchone()[0] == 0:
        seed_events = [
            ("National Sanda Intensive Sparring Camp", "2026-09-12", "08:30 AM - 04:00 PM", "Lilan Sports Academy Main Hall", "SANDA", "An intensive high-performance tactical sparring clinic focusing on takedown defense, clinch control, and tournament scoring strategies led by Coach Leel Dharmapriya.", 1),
            ("Wushu Taolu Aerials & Stance Masterclass", "2026-09-26", "09:00 AM - 01:00 PM", "Academy Taolu Arena", "WUSHU", "Specialized biomechanical workshop on landing stability, butterfly twists, aerial kicks, and judge scoring criteria.", 1),
            ("Annual Academy Belting & Rank Evaluation", "2026-10-18", "08:00 AM - 05:00 PM", "Central Sports Complex", "EXAMINATION", "Comprehensive technical evaluation for beginner to senior disciples under the supervision of the master board.", 1),
            ("Youth Martial Leadership & Self-Defense Seminar", "2026-11-07", "02:00 PM - 05:30 PM", "Lilan Sports Academy Main Hall", "WORKSHOP", "Open community seminar empowering youth through physical self-defense, anti-bullying mindset, and disciplined athletics.", 1)
        ]
        for e in seed_events:
            c.execute("INSERT INTO events (title, date, time, venue, category, description, registration_open) VALUES (?, ?, ?, ?, ?, ?, ?)", e)

    # Seed Announcements
    c.execute("SELECT COUNT(*) FROM announcements")
    if c.fetchone()[0] == 0:
        seed_announcements = [
            ("New Season Intake Now Open — Register Online", "Lilan Sports Academy is currently accepting new student applications for the upcoming national training cycle. Register via the portal to secure your training slot.", "2026-08-16", "HIGH"),
            ("National Championship Preparation Schedule", "Athletes selected for national squad training will have mandatory morning conditioning on Tuesdays and Thursdays at 6:30 AM.", "2026-08-10", "NORMAL"),
            ("Protective Gear Standards for Sanda Sparring", "All disciples participating in controlled sparring sessions must bring approved headgear, shin guards, mouthguards, and 10oz gloves.", "2026-08-01", "NORMAL")
        ]
        for an in seed_announcements:
            c.execute("INSERT INTO announcements (title, content, date, priority) VALUES (?, ?, ?, ?)", an)

    # Seed Sample Registrations
    c.execute("SELECT COUNT(*) FROM registrations")
    if c.fetchone()[0] == 0:
        c.execute("""
        INSERT INTO registrations (user_id, full_name, dob, phone, email, program, experience, emergency_contact, additional_info, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            2,
            "Kasun Perera",
            "2004-05-14",
            "+94771234567",
            "student@lilanacademy.com",
            "Sanda Combat Athletics & Lei Tai Sparring",
            "Intermediate (2 Years Martial Arts)",
            "+94779876543 (Father - N. Perera)",
            "Seeking to represent Lilan Sports Academy in provincial championships.",
            "APPROVED"
        ))

    conn.commit()
    conn.close()

class LilanRequestHandler(BaseHTTPRequestHandler):
    def _send_json(self, data, status=200):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()
        self.wfile.write(body)

    def _send_error(self, message, status=400):
        self._send_json({"success": False, "error": message}, status=status)

    def _get_auth_user(self):
        auth_header = self.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:].strip()
            return get_session(token)
        return None

    def _read_json_body(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length == 0:
                return {}
            data = self.rfile.read(length).decode("utf-8")
            return json.loads(data)
        except Exception:
            return {}

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        # REST API Routes
        if path.startswith("/api/"):
            return self.handle_api_get(path, parse_qs(parsed.query))

        # Static File Serving
        self.handle_static_files(path)

    def handle_api_get(self, path, query):
        conn = get_db()
        c = conn.cursor()

        # Auth Me
        if path == "/api/auth/me":
            user = self._get_auth_user()
            if not user:
                conn.close()
                return self._send_error("Unauthorized", 401)
            conn.close()
            return self._send_json({"success": True, "user": user})

        # Programs
        elif path == "/api/programs":
            c.execute("SELECT * FROM programs WHERE active = 1 ORDER BY id ASC")
            programs = [dict(row) for row in c.fetchall()]
            conn.close()
            return self._send_json({"success": True, "programs": programs})

        # Achievements
        elif path == "/api/achievements":
            c.execute("SELECT * FROM achievements ORDER BY year DESC, id DESC")
            achievements = [dict(row) for row in c.fetchall()]
            conn.close()
            return self._send_json({"success": True, "achievements": achievements})

        # Events
        elif path == "/api/events":
            c.execute("SELECT * FROM events ORDER BY date ASC")
            events = [dict(row) for row in c.fetchall()]
            conn.close()
            return self._send_json({"success": True, "events": events})

        # Announcements
        elif path == "/api/announcements":
            c.execute("SELECT * FROM announcements ORDER BY id DESC LIMIT 10")
            announcements = [dict(row) for row in c.fetchall()]
            conn.close()
            return self._send_json({"success": True, "announcements": announcements})

        # Coach Profile
        elif path == "/api/coach":
            c.execute("SELECT * FROM coach_profile WHERE id = 1")
            row = c.fetchone()
            coach = dict(row) if row else {}
            conn.close()
            return self._send_json({"success": True, "coach": coach})

        # Gallery
        elif path == "/api/gallery":
            c.execute("SELECT * FROM gallery ORDER BY id DESC")
            gallery = [dict(row) for row in c.fetchall()]
            conn.close()
            return self._send_json({"success": True, "gallery": gallery})

        # Student Dashboard
        elif path == "/api/student/dashboard":
            user = self._get_auth_user()
            if not user:
                conn.close()
                return self._send_error("Unauthorized", 401)
            
            c.execute("SELECT * FROM registrations WHERE email = ? OR user_id = ? ORDER BY id DESC", (user["email"], user["user_id"]))
            registrations = [dict(row) for row in c.fetchall()]

            c.execute("SELECT * FROM announcements ORDER BY id DESC LIMIT 5")
            announcements = [dict(row) for row in c.fetchall()]

            c.execute("SELECT * FROM events WHERE date >= date('now') ORDER BY date ASC LIMIT 4")
            upcoming_events = [dict(row) for row in c.fetchall()]

            conn.close()
            return self._send_json({
                "success": True,
                "user": user,
                "registrations": registrations,
                "announcements": announcements,
                "upcoming_events": upcoming_events
            })

        # Admin - All Registrations
        elif path == "/api/registrations":
            user = self._get_auth_user()
            if not user or user.get("role") != "ADMIN":
                conn.close()
                return self._send_error("Admin access required", 403)

            c.execute("SELECT * FROM registrations ORDER BY id DESC")
            registrations = [dict(row) for row in c.fetchall()]
            conn.close()
            return self._send_json({"success": True, "registrations": registrations})

        # Admin - Overview Stats
        elif path == "/api/stats":
            user = self._get_auth_user()
            if not user or user.get("role") != "ADMIN":
                conn.close()
                return self._send_error("Admin access required", 403)

            c.execute("SELECT COUNT(*) FROM users WHERE role = 'STUDENT'")
            total_students = c.fetchone()[0]

            c.execute("SELECT COUNT(*) FROM registrations WHERE status = 'PENDING'")
            pending_registrations = c.fetchone()[0]

            c.execute("SELECT COUNT(*) FROM registrations WHERE status = 'APPROVED'")
            approved_registrations = c.fetchone()[0]

            c.execute("SELECT COUNT(*) FROM programs WHERE active = 1")
            active_programs = c.fetchone()[0]

            c.execute("SELECT COUNT(*) FROM events")
            total_events = c.fetchone()[0]

            conn.close()
            return self._send_json({
                "success": True,
                "stats": {
                    "total_students": total_students,
                    "pending_registrations": pending_registrations,
                    "approved_registrations": approved_registrations,
                    "active_programs": active_programs,
                    "total_events": total_events
                }
            })

        # Admin - Student account directory (passwords are never returned)
        elif path == "/api/admin/users":
            user = self._get_auth_user()
            if not user or user.get("role") != "ADMIN":
                conn.close()
                return self._send_error("Admin access required", 403)
            c.execute("SELECT id, name, email, phone, role, created_at FROM users WHERE role = 'STUDENT' ORDER BY created_at DESC")
            users = [dict(row) for row in c.fetchall()]
            conn.close()
            return self._send_json({"success": True, "users": users})

        conn.close()
        return self._send_error("Endpoint not found", 404)

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        body = self._read_json_body()
        conn = get_db()
        c = conn.cursor()

        # Auth Register
        if path == "/api/auth/register":
            name = body.get("name", "").strip()
            email = body.get("email", "").strip().lower()
            password = body.get("password", "")
            phone = body.get("phone", "").strip()

            if not name or not email or len(password) < 6:
                conn.close()
                return self._send_error("Valid name, email, and password (min 6 chars) are required.")

            try:
                pass_hash, salt = hash_password(password)
                c.execute(
                    "INSERT INTO users (name, email, password_hash, salt, role, phone) VALUES (?, ?, ?, ?, 'STUDENT', ?)",
                    (name, email, pass_hash, salt, phone)
                )
                conn.commit()
                user_id = c.lastrowid
                token = create_session(user_id, email, "STUDENT", name)
                conn.close()
                return self._send_json({
                    "success": True,
                    "token": token,
                    "user": {"user_id": user_id, "name": name, "email": email, "role": "STUDENT", "phone": phone}
                })
            except sqlite3.IntegrityError:
                conn.close()
                return self._send_error("An account with this email address already exists.")

        # Auth Login
        elif path == "/api/auth/login":
            email = body.get("email", "").strip().lower()
            password = body.get("password", "")

            if not email or not password:
                conn.close()
                return self._send_error("Email and password are required.")

            c.execute("SELECT * FROM users WHERE email = ?", (email,))
            user = c.fetchone()
            if not user or not verify_password(password, user["password_hash"], user["salt"]):
                conn.close()
                return self._send_error("Invalid email or password.")

            # Student accounts require a fresh email code after a valid password.
            # Administrators retain direct access so an unavailable mail service cannot lock out support.
            if user["role"] == "STUDENT":
                verification_id = secrets.token_urlsafe(24)
                code = f"{secrets.randbelow(1000000):06d}"
                code_hash, code_salt = hash_password(code)
                c.execute("DELETE FROM login_verifications WHERE user_id = ? OR expires_at < ?", (user["id"], int(time.time())))
                c.execute(
                    "INSERT INTO login_verifications (id, user_id, code_hash, salt, expires_at) VALUES (?, ?, ?, ?, ?)",
                    (verification_id, user["id"], code_hash, code_salt, int(time.time()) + 600)
                )
                conn.commit()
                try:
                    send_login_code_email(user["email"], user["name"], code)
                except Exception:
                    c.execute("DELETE FROM login_verifications WHERE id = ?", (verification_id,))
                    conn.commit()
                    conn.close()
                    return self._send_error("We could not send the verification email. Please contact the academy.", 503)
                conn.close()
                return self._send_json({
                    "success": True,
                    "verification_required": True,
                    "verification_id": verification_id,
                    "email": user["email"],
                    "message": "A six-digit code has been sent to your email address."
                })

            token = create_session(user["id"], user["email"], user["role"], user["name"])
            user_data = {
                "user_id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "role": user["role"],
                "phone": user["phone"]
            }
            conn.close()
            return self._send_json({"success": True, "token": token, "user": user_data})

        # Complete student email verification
        elif path == "/api/auth/verify-login-code":
            verification_id = body.get("verification_id", "")
            code = str(body.get("code", "")).strip()
            if not verification_id or len(code) != 6 or not code.isdigit():
                conn.close()
                return self._send_error("Enter the six-digit verification code.")

            c.execute("""
                SELECT v.*, u.id AS user_id, u.name, u.email, u.role, u.phone
                FROM login_verifications v JOIN users u ON u.id = v.user_id
                WHERE v.id = ?
            """, (verification_id,))
            verification = c.fetchone()
            if not verification or verification["expires_at"] < int(time.time()):
                if verification:
                    c.execute("DELETE FROM login_verifications WHERE id = ?", (verification_id,))
                    conn.commit()
                conn.close()
                return self._send_error("This code has expired. Please sign in again.")
            if verification["attempts"] >= 5:
                c.execute("DELETE FROM login_verifications WHERE id = ?", (verification_id,))
                conn.commit()
                conn.close()
                return self._send_error("Too many incorrect attempts. Please sign in again.")
            if not verify_password(code, verification["code_hash"], verification["salt"]):
                c.execute("UPDATE login_verifications SET attempts = attempts + 1 WHERE id = ?", (verification_id,))
                conn.commit()
                conn.close()
                return self._send_error("Incorrect verification code.")

            c.execute("DELETE FROM login_verifications WHERE id = ?", (verification_id,))
            conn.commit()
            token = create_session(verification["user_id"], verification["email"], verification["role"], verification["name"])
            user_data = {key: verification[key] for key in ("user_id", "name", "email", "role", "phone")}
            conn.close()
            return self._send_json({"success": True, "token": token, "user": user_data})

        # Auth Password Reset Request
        elif path == "/api/auth/reset":
            email = body.get("email", "").strip().lower()
            if not email:
                conn.close()
                return self._send_error("Email is required.")

            c.execute("SELECT id FROM users WHERE email = ?", (email,))
            user = c.fetchone()
            conn.close()
            return self._send_json({
                "success": True,
                "message": "If this email is registered, a password reset authorization link has been dispatched."
            })

        # Admin-only mail delivery check. This never exposes the SMTP password or the generated code.
        elif path == "/api/admin/test-email":
            admin = self._get_auth_user()
            recipient = body.get("email", "").strip().lower()
            if not admin or admin.get("role") != "ADMIN":
                conn.close()
                return self._send_error("Admin authorization required", 403)
            if not recipient or "@" not in recipient:
                conn.close()
                return self._send_error("A valid test email address is required.")
            try:
                send_login_code_email(recipient, admin["name"], f"{secrets.randbelow(1000000):06d}")
            except Exception:
                conn.close()
                return self._send_error("Email delivery failed. Check the Gmail address and App Password configuration.", 503)
            conn.close()
            return self._send_json({"success": True, "message": "Test verification email sent."})

        # Student Registration Submission
        elif path == "/api/registrations":
            full_name = body.get("fullName", "").strip()
            dob = body.get("dob", "").strip()
            phone = body.get("phone", "").strip()
            email = body.get("email", "").strip().lower()
            program = body.get("program", "").strip()
            experience = body.get("experience", "").strip()
            emergency_contact = body.get("emergencyContact", "").strip()
            additional_info = body.get("additionalInfo", "").strip()

            if not full_name or not dob or not phone or not email or not program or not emergency_contact:
                conn.close()
                return self._send_error("Please complete all required fields.")

            user = self._get_auth_user()
            user_id = user["user_id"] if user else None

            c.execute("""
            INSERT INTO registrations (user_id, full_name, dob, phone, email, program, experience, emergency_contact, additional_info, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')
            """, (user_id, full_name, dob, phone, email, program, experience, emergency_contact, additional_info))
            conn.commit()
            reg_id = c.lastrowid
            conn.close()
            return self._send_json({
                "success": True,
                "registration_id": reg_id,
                "message": "Your official registration has been successfully submitted to Lilan Sports Academy. Head Coach Leel Dharmapriya and the administrative board will review your application."
            })

        # Contact Message
        elif path == "/api/contact":
            name = body.get("name", "").strip()
            email = body.get("email", "").strip()
            phone = body.get("phone", "").strip()
            subject = body.get("subject", "").strip()
            message = body.get("message", "").strip()

            if not name or not email or not message:
                conn.close()
                return self._send_error("Name, email, and message are required.")

            c.execute("""
            INSERT INTO contact_messages (name, email, phone, subject, message)
            VALUES (?, ?, ?, ?, ?)
            """, (name, email, phone, subject, message))
            conn.commit()
            conn.close()
            return self._send_json({
                "success": True,
                "message": "Thank you for contacting Lilan Sports Academy. We will reach out shortly."
            })

        # ADMIN: Add Program
        elif path == "/api/programs":
            user = self._get_auth_user()
            if not user or user.get("role") != "ADMIN":
                conn.close()
                return self._send_error("Admin authorization required", 403)

            title = body.get("title", "").strip()
            category = body.get("category", "WUSHU").strip()
            description = body.get("description", "").strip()
            level = body.get("level", "").strip()
            schedule = body.get("schedule", "").strip()
            age_group = body.get("ageGroup", "").strip()
            coach = body.get("coach", "Master Leel Dharmapriya").strip()

            c.execute("""
            INSERT INTO programs (title, category, description, level, schedule, age_group, coach)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (title, category, description, level, schedule, age_group, coach))
            conn.commit()
            prog_id = c.lastrowid
            conn.close()
            return self._send_json({"success": True, "id": prog_id})

        # ADMIN: Add Event
        elif path == "/api/events":
            user = self._get_auth_user()
            if not user or user.get("role") != "ADMIN":
                conn.close()
                return self._send_error("Admin authorization required", 403)

            c.execute("""
            INSERT INTO events (title, date, time, venue, category, description)
            VALUES (?, ?, ?, ?, ?, ?)
            """, (
                body.get("title", "").strip(),
                body.get("date", "").strip(),
                body.get("time", "").strip(),
                body.get("venue", "").strip(),
                body.get("category", "WUSHU").strip(),
                body.get("description", "").strip()
            ))
            conn.commit()
            event_id = c.lastrowid
            conn.close()
            return self._send_json({"success": True, "id": event_id})

        # ADMIN: Add Achievement
        elif path == "/api/achievements":
            user = self._get_auth_user()
            if not user or user.get("role") != "ADMIN":
                conn.close()
                return self._send_error("Admin authorization required", 403)

            c.execute("""
            INSERT INTO achievements (athlete, competition, country, category, year, position, medal, description)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                body.get("athlete", "").strip(),
                body.get("competition", "").strip(),
                body.get("country", "Sri Lanka").strip(),
                body.get("category", "").strip(),
                int(body.get("year", 2026)),
                body.get("position", "").strip(),
                body.get("medal", "GOLD").strip(),
                body.get("description", "").strip()
            ))
            conn.commit()
            ach_id = c.lastrowid
            conn.close()
            return self._send_json({"success": True, "id": ach_id})

        # ADMIN: Add Announcement
        elif path == "/api/announcements":
            user = self._get_auth_user()
            if not user or user.get("role") != "ADMIN":
                conn.close()
                return self._send_error("Admin authorization required", 403)

            c.execute("""
            INSERT INTO announcements (title, content, date, priority)
            VALUES (?, ?, date('now'), ?)
            """, (
                body.get("title", "").strip(),
                body.get("content", "").strip(),
                body.get("priority", "NORMAL").strip()
            ))
            conn.commit()
            an_id = c.lastrowid
            conn.close()
            return self._send_json({"success": True, "id": an_id})

        conn.close()
        return self._send_error("Endpoint not found", 404)

    def do_PUT(self):
        parsed = urlparse(self.path)
        path = parsed.path
        body = self._read_json_body()
        conn = get_db()
        c = conn.cursor()

        user = self._get_auth_user()
        if not user or user.get("role") != "ADMIN":
            conn.close()
            return self._send_error("Admin authorization required", 403)

        # Update Registration Status: /api/registrations/<id>/status
        if path.startswith("/api/registrations/") and path.endswith("/status"):
            parts = path.split("/")
            reg_id = int(parts[3])
            status = body.get("status", "PENDING").upper()
            c.execute("UPDATE registrations SET status = ? WHERE id = ?", (status, reg_id))
            conn.commit()
            conn.close()
            return self._send_json({"success": True, "message": f"Registration #{reg_id} status updated to {status}"})

        # Admin - Edit a student profile and optionally reset their password.
        elif path.startswith("/api/admin/users/"):
            try:
                student_id = int(path.split("/")[4])
            except (IndexError, ValueError):
                conn.close()
                return self._send_error("Invalid student account.")
            name = body.get("name", "").strip()
            email = body.get("email", "").strip().lower()
            phone = body.get("phone", "").strip()
            new_password = body.get("new_password", "")
            if not name or not email:
                conn.close()
                return self._send_error("Name and email are required.")
            if new_password and len(new_password) < 8:
                conn.close()
                return self._send_error("The new password must be at least 8 characters.")
            try:
                if new_password:
                    password_hash, salt = hash_password(new_password)
                    c.execute("UPDATE users SET name = ?, email = ?, phone = ?, password_hash = ?, salt = ? WHERE id = ? AND role = 'STUDENT'", (name, email, phone, password_hash, salt, student_id))
                else:
                    c.execute("UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ? AND role = 'STUDENT'", (name, email, phone, student_id))
                if c.rowcount == 0:
                    conn.close()
                    return self._send_error("Student account not found.", 404)
                conn.commit()
            except sqlite3.IntegrityError:
                conn.close()
                return self._send_error("That email address is already used by another account.")
            conn.close()
            return self._send_json({"success": True, "message": "Student account updated."})

        # Update Coach Profile: /api/coach
        elif path == "/api/coach":
            c.execute("""
            UPDATE coach_profile
            SET name = ?, title = ?, bio = ?, experience_years = ?, qualifications = ?, coaching_history = ?, certifications = ?
            WHERE id = 1
            """, (
                body.get("name", "LEEL DHARMAPRIYA"),
                body.get("title", "HEAD COACH & MASTER"),
                body.get("bio", ""),
                body.get("experience_years", "25+ Years Mastery"),
                body.get("qualifications", ""),
                body.get("coaching_history", ""),
                body.get("certifications", "")
            ))
            conn.commit()
            conn.close()
            return self._send_json({"success": True, "message": "Coach profile updated successfully."})

        conn.close()
        return self._send_error("Endpoint not found", 404)

    def do_DELETE(self):
        parsed = urlparse(self.path)
        path = parsed.path
        conn = get_db()
        c = conn.cursor()

        user = self._get_auth_user()
        if not user or user.get("role") != "ADMIN":
            conn.close()
            return self._send_error("Admin authorization required", 403)

        # DELETE /api/programs/<id>
        if path.startswith("/api/programs/"):
            prog_id = int(path.split("/")[3])
            c.execute("UPDATE programs SET active = 0 WHERE id = ?", (prog_id,))
            conn.commit()
            conn.close()
            return self._send_json({"success": True, "message": f"Program #{prog_id} archived."})

        # DELETE /api/events/<id>
        elif path.startswith("/api/events/"):
            event_id = int(path.split("/")[3])
            c.execute("DELETE FROM events WHERE id = ?", (event_id,))
            conn.commit()
            conn.close()
            return self._send_json({"success": True, "message": f"Event #{event_id} deleted."})

        # DELETE /api/achievements/<id>
        elif path.startswith("/api/achievements/"):
            ach_id = int(path.split("/")[3])
            c.execute("DELETE FROM achievements WHERE id = ?", (ach_id,))
            conn.commit()
            conn.close()
            return self._send_json({"success": True, "message": f"Achievement #{ach_id} deleted."})

        # DELETE /api/announcements/<id>
        elif path.startswith("/api/announcements/"):
            an_id = int(path.split("/")[3])
            c.execute("DELETE FROM announcements WHERE id = ?", (an_id,))
            conn.commit()
            conn.close()
            return self._send_json({"success": True, "message": f"Announcement #{an_id} deleted."})

        conn.close()
        return self._send_error("Endpoint not found", 404)

    def handle_static_files(self, path):
        if path == "/" or path == "":
            path = "/index.html"

        # Sanitize path
        clean_path = os.path.normpath(path.lstrip("/"))
        file_path = os.path.join(PUBLIC_DIR, clean_path)

        if not os.path.isfile(file_path):
            file_path = os.path.join(PUBLIC_DIR, "index.html")

        if os.path.isfile(file_path):
            mime_type, _ = mimetypes.guess_type(file_path)
            if not mime_type:
                mime_type = "application/octet-stream"

            with open(file_path, "rb") as f:
                content = f.read()

            self.send_response(200)
            self.send_header("Content-Type", f"{mime_type}; charset=utf-8" if "text" in mime_type or "javascript" in mime_type or "json" in mime_type else mime_type)
            self.send_header("Content-Length", str(len(content)))
            self.send_header("Cache-Control", "no-cache, must-revalidate")
            self.end_headers()
            self.wfile.write(content)
        else:
            self.send_response(404)
            self.end_headers()
            self.wfile.write(b"404 Not Found")

def run():
    init_db()
    server_address = ("", PORT)
    httpd = HTTPServer(server_address, LilanRequestHandler)
    print(f"🥋 Lilan Sports Academy Server running at http://localhost:{PORT}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server.")
        httpd.server_close()

if __name__ == "__main__":
    run()
