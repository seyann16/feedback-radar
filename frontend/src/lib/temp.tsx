import React, { useState } from 'react';

interface Task {
  id: number;
  text: string;
  completed: boolean;
}

const TaskList: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([
    { id: 1, text: 'Fix responsive navbar', completed: false },
    { id: 2, text: 'Optimize API endpoint', completed: true },
  ]);
  
  const toggleTask = (id: number) => {
    // <LOGIC_GAP_1>: How do we correctly update the 'completed' status 
    // for the task with this id WITHOUT mutating the state directly
    const updatedTasks = tasks.map(task => {
      if (task.id === id) {
        // <LOGIC_GAP_2>: What should we return here to create a new object?
        return { ...task, completed: !task.completed};
      }
      return task;
    });
    setTasks(updatedTasks);
  };

  return (
    <ul>
      {tasks.map(task => (
        <li key={task.id}>
          <input
            type="checkbox"
            checked={task.completed}
            onChange={() => toggleTask(task.id)}
          />
          <span>{task.text}</span>
        </li>
      ))}
    </ul>
  );
}; 
