import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './NewComponent.css';

export default function Dashboard() {
    const [tasks, setTasks] = useState([]);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [dueDate, setDueDate] = useState('');
    const [priority, setPriority] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [tasksFetching, setTasksFetching] = useState(false);
    const [userEmail, setUserEmail] = useState('');
    const [sortConfig, setSortConfig] = useState({ column: null, direction: null });
    const navigate = useNavigate();

    // Check authentication on mount
    useEffect(() => {
        const token = localStorage.getItem('jwtToken');
        if (!token) {
            navigate('/login');
            return;
        }
        // You can decode the token to get user info here if needed
        setUserEmail(localStorage.getItem('userEmail') || 'User');
        fetchTasks();
    }, [navigate]);

    const fetchTasks = async () => {
        setTasksFetching(true);
        try {
            const token = localStorage.getItem('jwtToken');
            const response = await fetch('http://localhost:8080/api/tasks/', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            if (response.ok) {
                const data = await response.json();
                setTasks(data);
            } else if (response.status === 401) {
                localStorage.removeItem('jwtToken');
                navigate('/login');
            }
        } catch (error) {
            setError('Error fetching tasks: ' + error.message);
        } finally {
            setTasksFetching(false);
        }
    };

    const addTask = async () => {
        // basic client validation
        if (name.trim() === '') {
            setError('Name is required');
            return;
        }
        if (description && description.length > 1000) {
            setError('Description cannot exceed 1000 characters');
            return;
        }
        if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
            setError('Due date must be in YYYY-MM-DD format');
            return;
        }
        if (priority && !['LOW','MEDIUM','HIGH'].includes(priority)) {
            setError('Priority must be Low, Medium or High');
            return;
        }

        setLoading(true);
        setError('');

        const newTask = {
            name,
            description,
            status: 'OPEN',
            dueDate,
            priority,
            isDeleted: false
        };
        try {
            const token = localStorage.getItem('jwtToken');
            const response = await fetch('http://localhost:8080/api/tasks/', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(newTask),
            });

            if (response.ok) {
                const savedTask = await response.json();
                setName('');
                setDescription('');
                setDueDate('');
                setPriority('');
                // Fetch updated task list to ensure proper display
                await fetchTasks();
            } else if (response.status === 401) {
                localStorage.removeItem('jwtToken');
                navigate('/login');
            } else if (response.status === 400) {
                const err = await response.json();
                setError(typeof err === 'string' ? err : JSON.stringify(err));
            } else if (response.status === 500) {
                setError('Failed to add task due to Server is down');
            } else {
                setError('Failed to add task');
            }
        } catch (error) {
            setError('Error adding task: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const toggleTask = async (id, currentStatus) => {
        const newStatus = currentStatus === 'COMPLETED' ? 'OPEN' : 'COMPLETED';
        try {
            const token = localStorage.getItem('jwtToken');
            const response = await fetch(`http://localhost:8080/api/tasks/${id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: newStatus }),
            });

            if (response.ok) {
                const updated = await response.json();
                setTasks(tasks.map(task => (task.id === id ? updated : task)));
            }
        } catch (error) {
            setError('Error updating task: ' + error.message);
        }
    };

    const handlePriorityChange = async (id, newPriority) => {
        // Don't make API call for empty value
        if (!newPriority) {
            return;
        }

        try {
            const token = localStorage.getItem('jwtToken');
            const response = await fetch(`http://localhost:8080/api/tasks/${id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ priority: newPriority }),
            });

            if (response.ok) {
                const updated = await response.json();
                setTasks(tasks.map(task => (task.id === id ? updated : task)));
            } else if (response.status === 401) {
                localStorage.removeItem('jwtToken');
                navigate('/login');
            } else if (response.status === 500) {
                setError('Failed to update priority due to Server is down');
            } else if (response.status === 400) {
                setError('Failed to update priority due to Bad Request');
            } else {
                setError('Failed to update priority');
            }
        } catch (error) {
            setError('Error updating priority: ' + error.message);
        }
    };

    const cycleSort = (column) => {
        setSortConfig(prev => {
            if (prev.column !== column) return { column, direction: 'asc' };
            if (prev.direction === 'asc') return { column, direction: 'desc' };
            return { column: null, direction: null };
        });
    };

    const getSortedTasks = () => {
        if (!sortConfig.column) return tasks;
        const sorted = [...tasks];
        const col = sortConfig.column;
        const dir = sortConfig.direction === 'asc' ? 1 : -1;

        const priorityOrder = { 'LOW': 1, 'MEDIUM': 2, 'HIGH': 3 };

        sorted.sort((a, b) => {
            const va = a[col] ?? '';
            const vb = b[col] ?? '';
            if (col === 'priority') {
                return ( (priorityOrder[va] || 0) - (priorityOrder[vb] || 0) ) * dir;
            }
            if (col === 'dueDate') {
                const da = va ? new Date(va) : new Date(0);
                const db = vb ? new Date(vb) : new Date(0);
                return (da - db) * dir;
            }
            // string compare
            return String(va).localeCompare(String(vb)) * dir;
        });
        return sorted;
    };

    const deleteTask = async (id) => {
        try {
            const token = localStorage.getItem('jwtToken');
            const response = await fetch(`http://localhost:8080/api/tasks/${id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                setTasks(tasks.filter(task => task.id !== id));
            } else if (response.status === 401) {
                localStorage.removeItem('jwtToken');
                navigate('/login');
            }
        } catch (error) {
            setError('Error deleting task: ' + error.message);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('jwtToken');
        localStorage.removeItem('tokenType');
        localStorage.removeItem('userEmail');
        navigate('/login');
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter') addTask();
    };

    return (
        <div className="dashboard-container">
            <header className="dashboard-header">
                <div className="header-content">
                    <h1>📋 Task Manager</h1>
                    <div className="header-right">
                        <span className="user-info">👤 {userEmail}</span>
                        <button onClick={handleLogout} className="logout-btn">Logout</button>
                    </div>
                </div>
            </header>

            <main className="dashboard-main">
                <div className="task-container">
                    {error && <div className="error-message">{error}</div>}
                    
                    <div className="input-group">
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Task name *"
                            className="task-input"
                        />
                        <input
                            type="text"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Description*"
                            className="task-input"
                        />
                        <input
                            type="date"
                            value={dueDate}
                            onChange={(e) => setDueDate(e.target.value)}
                            className="task-input"
                        />
                        <select
                            value={priority}
                            onChange={(e) => setPriority(e.target.value)}
                            className="task-input"
                        >
                            <option value="">Select Priority</option>
                            <option value="LOW">Low</option>
                            <option value="MEDIUM">Medium</option>
                            <option value="HIGH">High</option>
                        </select>
                        <button 
                            onClick={addTask} 
                            disabled={loading}
                            className="add-task-btn"
                        >
                            {loading ? 'Adding...' : '+ Add Task'}
                        </button>
                    </div>

                    <div className="tasks-section">
                        <h2>Your Tasks ({tasks.length})</h2>
                        {tasksFetching ? (
                            <div className="loading-spinner">
                                <div className="spinner"></div>
                                <p>Loading tasks...</p>
                            </div>
                        ) : tasks.length === 0 ? (
                            <p className="no-tasks">No tasks yet. Add one to get started! 🎯</p>
                        ) : (
                            <div className="task-table">
                                <div className="task-row header">
                                    <div className="cell small"></div>
                                    <div className="cell name" onClick={() => cycleSort('name')}>Name {sortConfig.column === 'name' ? (sortConfig.direction === 'asc' ? '▲' : '▼') : ''}</div>
                                    <div className="cell desc" onClick={() => cycleSort('description')}>Description {sortConfig.column === 'description' ? (sortConfig.direction === 'asc' ? '▲' : '▼') : ''}</div>
                                    <div className="cell status" onClick={() => cycleSort('status')}>Status {sortConfig.column === 'status' ? (sortConfig.direction === 'asc' ? '▲' : '▼') : ''}</div>
                                    <div className="cell priority" onClick={() => cycleSort('priority')}>Priority {sortConfig.column === 'priority' ? (sortConfig.direction === 'asc' ? '▲' : '▼') : ''}</div>
                                    <div className="cell date" onClick={() => cycleSort('dueDate')}>Due Date {sortConfig.column === 'dueDate' ? (sortConfig.direction === 'asc' ? '▲' : '▼') : ''}</div>
                                    <div className="cell actions">Actions</div>
                                </div>

                                {getSortedTasks().map(task => {
                                    const isCompleted = task.status === 'COMPLETED';
                                    return (
                                        <div key={task.id} className={`task-row ${isCompleted ? 'completed' : ''}`}>
                                            <div className="cell small">
                                                <input
                                                    type="checkbox"
                                                    checked={isCompleted}
                                                    onChange={() => toggleTask(task.id, task.status)}
                                                    className="task-checkbox"
                                                />
                                            </div>
                                            <div className="cell name">{task.name}</div>
                                            <div className="cell desc">{task.description}</div>
                                            <div className="cell status">{task.status}</div>
                                            <div className="cell priority">
                                                <select 
                                                    value={task.priority ? task.priority.toUpperCase() : ''} 
                                                    onChange={(e) => handlePriorityChange(task.id, e.target.value)} 
                                                    className="row-priority-select"
                                                >
                                                    <option value="">Select Priority</option>
                                                    <option value="LOW">Low</option>
                                                    <option value="MEDIUM">Medium</option>
                                                    <option value="HIGH">High</option>
                                                </select>
                                            </div>
                                            <div className="cell date">{task.dueDate || '-'}</div>
                                            <div className="cell actions">
                                                <button 
                                                    onClick={() => deleteTask(task.id)} 
                                                    className="delete-btn"
                                                >
                                                    🗑️ Delete
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}