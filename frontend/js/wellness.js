const exercises = {
    breathing: { title: "Breathing", icon: "🌬️", color: "#0ea5e9", time: 240, steps: ["Find a seat", "Inhale 4s", "Hold 4s", "Exhale 4s"] },
    eyeRest: { title: "Eye Rest", icon: "👁️", color: "#8b5cf6", time: 120, steps: ["Look away from screen", "Blink rapidly", "Focus on distant object", "Palm your eyes"] },
    stretching: { title: "Stretching", icon: "🧘", color: "#22c55e", time: 300, steps: ["Shoulder rolls", "Neck tilt left/right", "Reach for the sky", "Forward fold"] },
    meditation: { title: "Meditation", icon: "🧠", color: "#f59e0b", time: 600, steps: ["Close your eyes", "Focus on breath", "Acknowledge thoughts", "Let thoughts go"] }
};

let timeLeft, timerId, currentExercise, completedCount = 2;
const alarm = document.getElementById('alarmSound');

// Unlock audio
let audioUnlocked = false;
document.body.addEventListener('click', () => {
    if(!audioUnlocked){
        alarm.play().then(() => alarm.pause());
        alarm.currentTime = 0;
        audioUnlocked = true;
    }
}, { once: true });

function startExercise(key) {
    currentExercise = exercises[key];
    timeLeft = currentExercise.time;
    document.getElementById('modalTitle').innerText = currentExercise.title + " Exercise";
    document.getElementById('modalIcon').innerText = currentExercise.icon;
    document.getElementById('modalIcon').style.backgroundColor = currentExercise.color;
    document.getElementById('startBtn').style.backgroundColor = currentExercise.color;
    document.getElementById('timer').style.color = currentExercise.color;
    
    const stepsUl = document.getElementById('modalSteps');
    stepsUl.innerHTML = currentExercise.steps.map(s => `<li>✓ ${s}</li>`).join('');
    
    updateDisplay();
    document.getElementById('exerciseModal').style.display = 'flex';
}

function toggleTimer() {
    const btn = document.getElementById('startBtn');
    if (timerId) {
        clearInterval(timerId); 
        timerId = null; 
        btn.innerText = "Resume";
    } else {
        btn.innerText = "Pause";
        if (!alarm.playing) {
            alarm.play().then(() => alarm.pause());
            alarm.currentTime = 0;
            alarm.playing = true;
        }
        timerId = setInterval(() => {
            if(timeLeft > 0){
                timeLeft--;
                updateDisplay();
            } else {
                clearInterval(timerId); 
                timerId = null;
                alarm.loop = true;
                alarm.play();
                closeModal();
                document.getElementById('alarmModal').style.display = 'flex';
            }
        }, 1000);
    }
}

function updateDisplay() {
    const m = Math.floor(timeLeft / 60);
    const s = timeLeft % 60;
    document.getElementById('timer').innerText = `${m}:${s<10?'0':''}${s}`;
}

function closeModal() {
    document.getElementById('exerciseModal').style.display = 'none';
    if(timerId) clearInterval(timerId);
    timerId = null;
    alarm.pause();
    alarm.currentTime = 0;
    document.getElementById('startBtn').innerText = "Start";
}

function turnOffAlarm() {
    alarm.pause();
    alarm.currentTime = 0;
    document.getElementById('alarmModal').style.display = 'none';
}