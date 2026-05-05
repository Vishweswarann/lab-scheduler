import { useState } from 'react';
import './App.css';

function App() {
  const [jobs, setJobs] = useState([]);
  const [pid, setPid] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [burstTime, setBurstTime] = useState('');
  const [priority, setPriority] = useState(''); // New state for Priority
  const [quantum, setQuantum] = useState(2);
  const [algorithm, setAlgorithm] = useState('Priority'); // Set Priority as default
  const [results, setResults] = useState(null);

  // Add a new job to the queue
  const handleAddJob = (e) => {
    e.preventDefault();
    if (!pid || arrivalTime === '' || burstTime === '') return;
    
    setJobs([...jobs, { 
      id: pid, 
      arrivalTime: Number(arrivalTime), 
      burstTime: Number(burstTime),
      priority: Number(priority) || 0 // Default to 0 if left blank
    }]);
    
    setPid('');
    setArrivalTime('');
    setBurstTime('');
    setPriority('');
  };

  // Main Scheduling Logic
  const calculateSchedule = () => {
    if (jobs.length === 0) return;

    let time = 0;
    let gantt = [];
    let metrics = [];
    
    // Create a fresh copy of jobs
    let currentJobs = jobs.map(j => ({ ...j }));

    if (algorithm === 'Priority') {
      // --- NON-PREEMPTIVE PRIORITY LOGIC ---
      // Lower number = Higher Priority
      let completed = 0;
      while (completed < currentJobs.length) {
        let availableJobs = currentJobs.filter(j => j.arrivalTime <= time && !j.done);
        
        if (availableJobs.length === 0) {
          let nextArrival = Math.min(...currentJobs.filter(j => !j.done).map(j => j.arrivalTime));
          gantt.push({ id: 'IDLE', start: time, end: nextArrival });
          time = nextArrival;
          continue;
        }

        // Sort by priority (lowest number first). If tied, sort by arrival time.
        availableJobs.sort((a, b) => {
          if (a.priority === b.priority) return a.arrivalTime - b.arrivalTime;
          return a.priority - b.priority;
        });
        
        let job = availableJobs[0];

        gantt.push({ id: job.id, start: time, end: time + job.burstTime });
        time += job.burstTime;
        
        let originalJob = currentJobs.find(j => j.id === job.id);
        originalJob.done = true;
        completed++;

        metrics.push({
          id: job.id,
          completionTime: time,
          turnaroundTime: time - job.arrivalTime,
          waitTime: (time - job.arrivalTime) - job.burstTime
        });
      }

    } else if (algorithm === 'FCFS') {
      // --- FIRST COME FIRST SERVED LOGIC ---
      currentJobs.sort((a, b) => a.arrivalTime - b.arrivalTime);
      
      currentJobs.forEach(job => {
        if (time < job.arrivalTime) {
          gantt.push({ id: 'IDLE', start: time, end: job.arrivalTime });
          time = job.arrivalTime;
        }
        gantt.push({ id: job.id, start: time, end: time + job.burstTime });
        time += job.burstTime;
        
        metrics.push({
          id: job.id,
          completionTime: time,
          turnaroundTime: time - job.arrivalTime,
          waitTime: (time - job.arrivalTime) - job.burstTime
        });
      });

    } else if (algorithm === 'SJF') {
      // --- SHORTEST JOB FIRST LOGIC ---
      let completed = 0;
      while (completed < currentJobs.length) {
        let availableJobs = currentJobs.filter(j => j.arrivalTime <= time && !j.done);
        
        if (availableJobs.length === 0) {
          let nextArrival = Math.min(...currentJobs.filter(j => !j.done).map(j => j.arrivalTime));
          gantt.push({ id: 'IDLE', start: time, end: nextArrival });
          time = nextArrival;
          continue;
        }

        availableJobs.sort((a, b) => a.burstTime - b.burstTime);
        let job = availableJobs[0];

        gantt.push({ id: job.id, start: time, end: time + job.burstTime });
        time += job.burstTime;
        
        let originalJob = currentJobs.find(j => j.id === job.id);
        originalJob.done = true;
        completed++;

        metrics.push({
          id: job.id,
          completionTime: time,
          turnaroundTime: time - job.arrivalTime,
          waitTime: (time - job.arrivalTime) - job.burstTime
        });
      }

    } else if (algorithm === 'RR') {
      // --- ROUND ROBIN LOGIC ---
      let remainingJobs = currentJobs.map(j => ({ ...j, remainingBurst: j.burstTime }))
                                     .sort((a, b) => a.arrivalTime - b.arrivalTime);
      let queue = [];
      let completedCount = 0;
      let currentIndex = 0;

      while (currentIndex < remainingJobs.length && remainingJobs[currentIndex].arrivalTime <= time) {
        queue.push(remainingJobs[currentIndex]);
        currentIndex++;
      }

      while (completedCount < remainingJobs.length) {
        if (queue.length === 0) {
          time = remainingJobs[currentIndex].arrivalTime;
          gantt.push({ id: 'IDLE', start: gantt[gantt.length-1]?.end || 0, end: time });
          while (currentIndex < remainingJobs.length && remainingJobs[currentIndex].arrivalTime <= time) {
            queue.push(remainingJobs[currentIndex]);
            currentIndex++;
          }
          continue;
        }

        let currentJob = queue.shift();
        let executeTime = Math.min(currentJob.remainingBurst, quantum);

        gantt.push({ id: currentJob.id, start: time, end: time + executeTime });
        time += executeTime;
        currentJob.remainingBurst -= executeTime;

        while (currentIndex < remainingJobs.length && remainingJobs[currentIndex].arrivalTime <= time) {
          queue.push(remainingJobs[currentIndex]);
          currentIndex++;
        }

        if (currentJob.remainingBurst > 0) {
          queue.push(currentJob);
        } else {
          completedCount++;
          metrics.push({ 
            id: currentJob.id, 
            completionTime: time, 
            turnaroundTime: time - currentJob.arrivalTime, 
            waitTime: (time - currentJob.arrivalTime) - currentJob.burstTime 
          });
        }
      }
    }

    setResults({ gantt, metrics });
  };

  return (
    <div className="container">
      <h1>University Lab Scheduling</h1>
      <p>CPU Allocation Visualizer</p>

      <div className="input-section">
        <form onSubmit={handleAddJob} className="job-form">
          <input type="text" placeholder="Process ID (e.g., P1)" value={pid} onChange={e => setPid(e.target.value)} required />
          <input type="number" placeholder="Arrival Time (ms)" value={arrivalTime} onChange={e => setArrivalTime(e.target.value)} min="0" required />
          <input type="number" placeholder="Burst Time (ms)" value={burstTime} onChange={e => setBurstTime(e.target.value)} min="1" required />
          
          {/* Only show priority input if Priority algorithm is selected */}
          {algorithm === 'Priority' && (
            <input type="number" placeholder="Priority (Lower = VIP)" value={priority} onChange={e => setPriority(e.target.value)} required />
          )}
          
          <button type="submit">Add Job</button>
        </form>

        <div className="controls-section">
          <label>Algorithm: </label>
          <select value={algorithm} onChange={e => setAlgorithm(e.target.value)}>
            <option value="Priority">Priority Scheduling</option>
            <option value="RR">Round Robin</option>
            <option value="FCFS">First-Come, First-Served (FCFS)</option>
            <option value="SJF">Shortest Job First (SJF)</option>
          </select>

          {algorithm === 'RR' && (
            <>
              <label style={{marginLeft: '15px'}}>Time Quantum: </label>
              <input type="number" style={{width: '60px'}} value={quantum} onChange={e => setQuantum(Number(e.target.value))} min="1" />
            </>
          )}
          
          <button onClick={calculateSchedule} className="calc-btn">Run Scheduler</button>
          <button onClick={() => {setJobs([]); setResults(null);}} className="clear-btn">Clear All</button>
        </div>
      </div>

      <div className="jobs-list">
        <h3>Pending Jobs:</h3>
        {jobs.length === 0 ? <p>No jobs added yet.</p> : (
          <ul>
            {jobs.map((job, index) => (
              <li key={index}>
                {job.id} - Arrival: {job.arrivalTime}ms | Burst: {job.burstTime}ms 
                {algorithm === 'Priority' ? ` | Priority: ${job.priority}` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>

      {results && (
        <div className="results-section">
          <h2>Execution Timeline (Gantt Chart)</h2>
          <div className="gantt-chart">
            {results.gantt.map((block, index) => (
              <div key={index} className={`gantt-block ${block.id === 'IDLE' ? 'idle' : ''}`}>
                <span className="pid">{block.id}</span>
                <span className="time">{block.start} - {block.end}</span>
              </div>
            ))}
          </div>

          <h2>Performance Metrics</h2>
          <table>
            <thead>
              <tr>
                <th>Process ID</th>
                <th>Completion Time</th>
                <th>Turnaround Time</th>
                <th>Wait Time</th>
              </tr>
            </thead>
            <tbody>
              {results.metrics.map(m => (
                <tr key={m.id}>
                  <td>{m.id}</td>
                  <td>{m.completionTime}ms</td>
                  <td>{m.turnaroundTime}ms</td>
                  <td>{m.waitTime}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default App;