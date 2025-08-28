// Direct test of Zapier MCP Calendar
const MCPCompatibilityLayer = require('./server/utils/MCP');

async function testCalendarDirect() {
  console.log('📅 Testing Direct Calendar Access via MCP...\n');
  
  try {
    const mcp = new MCPCompatibilityLayer();
    await mcp.bootMCPServers();
    
    const zapierMcp = mcp.mcps.zapier;
    if (!zapierMcp) {
      console.log('❌ Zapier MCP not found');
      return;
    }
    
    console.log('✅ Zapier MCP connected');
    
    // Get today and next week dates
    const today = new Date();
    const nextMonday = new Date(today);
    nextMonday.setDate(today.getDate() + (8 - today.getDay()) % 7 || 7);
    const nextSunday = new Date(nextMonday);
    nextSunday.setDate(nextMonday.getDate() + 6);
    
    console.log(`\n📆 Checking calendar from ${nextMonday.toDateString()} to ${nextSunday.toDateString()}\n`);
    
    // Call the calendar tool
    console.log('Calling google_calendar_find_events...');
    const result = await zapierMcp.callTool({
      name: 'google_calendar_find_events',
      arguments: {
        instructions: 'Find all events for next week',
        start_time: nextSunday.toISOString().split('T')[0] + ' 11:59pm',
        end_time: nextMonday.toISOString().split('T')[0]
      }
    });
    
    console.log('\n📋 Your Calendar Events:');
    console.log(JSON.stringify(result, null, 2));
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
  
  process.exit(0);
}

testCalendarDirect();