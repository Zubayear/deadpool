import ws from 'k6/ws';

export const options = {
    vus: 100,         // number of virtual users
    duration: '60s', // test duration
};

export default function () {
    const url = 'ws://localhost:3000/socket.io/?EIO=4&transport=websocket';

    ws.connect(url, {}, function (socket) {
        socket.on('open', function () {
            // console.log('Connected');

            // Send the Socket.IO CONNECT message to join namespace "/"
            socket.send('40');

            // After 1 second, send our search event
            socket.setTimeout(function () {
                const searchKey = `test-${__VU}-${Date.now()}`;
                socket.send(`42["search",{"searchKey":"${searchKey}"}]`);
                // console.log(`Sent search request: ${searchKey}`);
            }, 1000);
        });

        socket.on('message', function (msg) {
            // console.log('Message:', msg);
        });

        // Disconnect after 5s
        socket.setTimeout(function () {
            socket.close();
        }, 5000);
    });
}
