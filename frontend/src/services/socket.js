import { io } from 'socket.io-client';

const socket = io(process.env.REACT_APP_WS_URL, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: 5,
});

export const connectSocket = (callback) => {
    socket.on('connect', () => {
        console.log('Connected to WebSocket');
        callback?.();
    });

    socket.on('disconnect', () => {
        console.log('Disconnected from WebSocket');
    });

    return socket;
};

export default socket;
