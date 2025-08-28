// Test MCP Zapier Connection
// This script tests if the MCP Zapier server is working correctly

import MCPCompatibilityLayer from './server/utils/MCP/index.js';

async function testMCPZapier() {
  console.log('🧪 Testing MCP Zapier Connection...\n');
  
  try {
    // Initialize MCP
    const mcp = new MCPCompatibilityLayer();
    
    // Boot MCP servers
    console.log('1. Booting MCP servers...');
    await mcp.bootMCPServers();
    
    // Check active servers
    console.log('2. Checking active MCP servers...');
    const activeServers = await mcp.activeMCPServers();
    console.log('   Active servers:', activeServers);
    
    // Get server status
    console.log('\n3. Getting server details...');
    const servers = await mcp.servers();
    
    for (const server of servers) {
      console.log(`\n   📡 ${server.name}:`);
      console.log(`      Status: ${server.running ? '✅ Running' : '❌ Not Running'}`);
      console.log(`      Tools: ${server.tools.length} available`);
      
      if (server.error) {
        console.log(`      Error: ${server.error}`);
      }
      
      if (server.tools.length > 0) {
        console.log('      Available tools:');
        server.tools.slice(0, 5).forEach(tool => {
          console.log(`        - ${tool.name}: ${tool.description?.substring(0, 50)}...`);
        });
        if (server.tools.length > 5) {
          console.log(`        ... and ${server.tools.length - 5} more`);
        }
      }
    }
    
    // Test Zapier specifically
    console.log('\n4. Testing Zapier MCP specifically...');
    const zapierServer = servers.find(s => s.name === 'zapier');
    
    if (zapierServer && zapierServer.running) {
      console.log('   ✅ Zapier MCP is running!');
      console.log(`   📊 ${zapierServer.tools.length} tools available`);
      
      // Try to ping the server
      const zapierMcp = mcp.mcps.zapier;
      if (zapierMcp) {
        console.log('\n5. Pinging Zapier MCP server...');
        const pingResult = await zapierMcp.ping();
        console.log(`   Ping result: ${pingResult ? '✅ Success' : '❌ Failed'}`);
        
        // List a few tools
        if (zapierServer.tools.length > 0) {
          console.log('\n6. Google Calendar tools found:');
          const calendarTools = zapierServer.tools.filter(t => 
            t.name.includes('google_calendar')
          );
          calendarTools.forEach(tool => {
            console.log(`   📅 ${tool.name}`);
          });
        }
      }
    } else {
      console.log('   ❌ Zapier MCP is not running');
      if (zapierServer?.error) {
        console.log(`   Error: ${zapierServer.error}`);
      }
    }
    
    console.log('\n✨ MCP Test Complete!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
  }
  
  // Exit after test
  process.exit(0);
}

// Run the test
testMCPZapier();