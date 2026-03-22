let currentDate = new Date();
let events = JSON.parse(localStorage.getItem('planner_data')) || [];

function renderCalendar() {
    const cal = document.getElementById('calendar');
    const monthLabel = document.getElementById('monthDisplay');
    const headerDays = cal.querySelectorAll('.weekday');
    
    // Keep weekday headers
    cal.innerHTML = '';
    headerDays.forEach(hd => cal.appendChild(hd));

    monthLabel.innerText = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(currentDate);
    
    const year = currentDate.getFullYear(), month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    // Padding for first week
    for(let i=0; i<firstDay; i++) cal.innerHTML += `<div class="day-cell"></div>`;

    // Generate Days
    for(let d=1; d<=totalDays; d++) {
        const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
        const filteredEvents = events.filter(e => e.date === dateStr);
        let html = filteredEvents.map(e => `
            <div class="event-label ${e.color}">
                <span>${e.title}</span>
                <span class="delete-btn" onclick="event.stopPropagation(); deleteEvent('${e.id}')">&times;</span>
            </div>
        `).join('');
        cal.innerHTML += `
            <div class="day-cell" onclick="openEventModal('${dateStr}')">
                <span class="day-num">${d}</span>
                ${html}
            </div>`;
    }
}

function changeDate(dir) {
    currentDate.setMonth(currentDate.getMonth() + dir);
    renderCalendar();
}

function openEventModal(prefillDate) {
    if(prefillDate) document.getElementById('eventDate').value = prefillDate;
    document.getElementById('modal').style.display='flex';
}

function closeEventModal() { 
    document.getElementById('modal').style.display='none'; 
}

function saveEvent() {
    const title = document.getElementById('eventTitle').value;
    const date = document.getElementById('eventDate').value;
    const color = document.getElementById('eventColor').value;
    if(title && date) {
        events.push({ id: Date.now().toString(), title, date, color });
        localStorage.setItem('planner_data', JSON.stringify(events));
        closeEventModal();
        renderCalendar();
    }
}

function deleteEvent(id) {
    events = events.filter(e => e.id !== id);
    localStorage.setItem('planner_data', JSON.stringify(events));
    renderCalendar();
}

// Live Search
document.getElementById('searchInput').oninput = (e) => {
    const query = e.target.value.toLowerCase();
    document.querySelectorAll('.event-label').forEach(el => {
        el.style.display = el.innerText.toLowerCase().includes(query) ? 'flex' : 'none';
    });
}

renderCalendar();