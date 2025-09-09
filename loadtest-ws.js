const io = require('socket.io-client');
const { performance } = require('perf_hooks');
const { v4: uuidv4 } = require('uuid');

// --- Configuration ---
const SERVER_URL = 'http://localhost:3000';
const NUM_CLIENTS = 100; // Number of concurrent users
const REQUEST_INTERVAL_MS = 1000; // Delay between each search request (per client)
const TEST_DURATION_MS = 60 * 1000; // Test duration in milliseconds (e.g., 1 minute)
const BASE_SEARCH_KEY = 'load_test_key';

// --- Metrics ---
let connections = 0;
let requestsSent = 0;
let completedRequests = 0;
const requestStartTimes = {}; // To store the timestamp of each request
const latencies = []; // To store latency of each completed request

console.log(`Starting load test with ${NUM_CLIENTS} clients for ${TEST_DURATION_MS / 1000} seconds...`);

function runLoadTest() {
  const start = performance.now();

  for (let i = 0; i < NUM_CLIENTS; i++) {
    const socket = io(SERVER_URL, {
      transports: ['websocket'],
    });

    socket.on('connect', () => {
      connections++;
      if (connections === NUM_CLIENTS) {
        console.log(`✅ All ${NUM_CLIENTS} clients connected successfully.`);
      }

      // Send a search request periodically
      const intervalId = setInterval(() => {
        const requestId = uuidv4(); // Generate a unique ID for each request
        const uniqueSearchKey = `${BASE_SEARCH_KEY}_${i}_${requestsSent}`;

        requestStartTimes[requestId] = performance.now();
        socket.emit('search', { searchKey: uniqueSearchKey, requestId: requestId });
        requestsSent++;
      }, REQUEST_INTERVAL_MS);

      // Stop sending messages when the test ends
      setTimeout(() => {
        clearInterval(intervalId);
      }, TEST_DURATION_MS);
    });

    socket.on('search-event', (event) => {
      // Check if the event has a request ID and if it exists in our tracking map
      if (event.requestId && requestStartTimes[event.requestId]) {
        // We only care about the completed event for latency tracking
        if (event.status === 'completed') {
          const latency = performance.now() - requestStartTimes[event.requestId];
          latencies.push(latency);
          delete requestStartTimes[event.requestId]; // Clean up the map
          completedRequests++;
        }
      }
    });

    socket.on('disconnect', (reason) => {
      connections--;
      console.log(`Client disconnected: ${reason}. Active connections: ${connections}`);
    });

    socket.on('connect_error', (error) => {
      console.error(`Connection error: ${error.message}`);
    });
  }

  // Log final metrics after the test duration
  setTimeout(() => {
    const end = performance.now();
    const duration = (end - start) / 1000;
    const requestsPerSecond = completedRequests / duration;

    // Calculate average latency
    const totalLatency = latencies.reduce((sum, current) => sum + current, 0);
    const avgLatency = latencies.length > 0 ? totalLatency / latencies.length : 0;

    console.log('\n--- Test Summary ---');
    console.log(`Total duration: ${duration.toFixed(2)}s`);
    console.log(`Total connections made: ${NUM_CLIENTS}`);
    console.log(`Active connections at end: ${connections}`);
    console.log(`Total requests sent: ${requestsSent}`);
    console.log(`Total completed requests: ${completedRequests}`);
    console.log(`Success Rate: ${(completedRequests / requestsSent * 100).toFixed(2)}%`);
    console.log(`Requests per second: ${requestsPerSecond.toFixed(2)} reqs/sec`);
    console.log(`Average latency: ${avgLatency.toFixed(2)} ms`);
    console.log('--------------------');

    process.exit(0);
  }, TEST_DURATION_MS + 2000);
}

// Start the test
runLoadTest();