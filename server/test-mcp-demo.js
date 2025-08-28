#!/usr/bin/env node
// Demonstration of MCP Calendar Inquiry
// This shows how MCP actually queries your real calendar

const MCPCompatibilityLayer = require('./utils/MCP');

async function demonstrateMCPInquiry() {
  console.log('=' .repeat(60));
  console.log('🚀 MCP CALENDAR INQUIRY DEMONSTRATION');
  console.log('=' .repeat(60));
  console.log('\nThis demonstrates how AnythingLLM queries your real calendar\n');
  
  try {
    // Step 1: Initialize MCP
    console.log('STEP 1: Initializing MCP System...');
    const mcp = new MCPCompatibilityLayer();
    
    // Step 2: Boot MCP servers
    console.log('STEP 2: Starting MCP Servers...');
    await mcp.bootMCPServers();
    
    // Step 3: Get Zapier MCP instance
    const zapierMcp = mcp.mcps.zapier;
    
    if (!zapierMcp) {
      console.log('❌ Zapier MCP not available');
      process.exit(1);
    }
    
    console.log('✅ Zapier MCP Connected Successfully!\n');
    
    // Step 4: Show available calendar tools
    console.log('STEP 3: Available Calendar Tools:');
    const tools = (await zapierMcp.listTools()).tools;
    const calendarTools = tools.filter(t => t.name.includes('calendar'));
    
    calendarTools.forEach(tool => {
      console.log(`  📅 ${tool.name}`);
    });
    
    // Step 5: Prepare the inquiry
    console.log('\n' + '='.repeat(60));
    console.log('STEP 4: EXECUTING CALENDAR INQUIRY');
    console.log('='.repeat(60));
    
    // Calculate next week dates
    const today = new Date();
    const dayOfWeek = today.getDay();
    const daysUntilMonday = dayOfWeek === 0 ? 1 : (8 - dayOfWeek);
    const nextMonday = new Date(today);
    nextMonday.setDate(today.getDate() + daysUntilMonday);
    
    const nextSunday = new Date(nextMonday);
    nextSunday.setDate(nextMonday.getDate() + 6);
    
    console.log(`\nQuery: "How many meetings next week?"`);
    console.log(`Date Range: ${nextMonday.toDateString()} to ${nextSunday.toDateString()}\n`);
    
    // Step 6: Execute the MCP tool call
    console.log('Calling: google_calendar_find_events');
    console.log('Parameters:');
    console.log(`  - instructions: "Find all events for next week"`);
    console.log(`  - start_time: "${nextSunday.toISOString().split('T')[0]} 11:59pm"`);
    console.log(`  - end_time: "${nextMonday.toISOString().split('T')[0]}"`);
    console.log('\n📡 Sending request to Zapier MCP...');
    console.log('   ↓');
    console.log('📊 Zapier processes request...');
    console.log('   ↓');
    console.log('🔐 Zapier uses your OAuth token...');
    console.log('   ↓'); 
    console.log('📅 Google Calendar API called...');
    console.log('   ↓');
    console.log('📥 Receiving response...\n');
    
    const startTime = Date.now();
    
    try {
      const result = await zapierMcp.callTool({
        name: 'google_calendar_find_events',
        arguments: {
          instructions: 'Find all events for next week',
          start_time: nextSunday.toISOString().split('T')[0] + ' 11:59pm',
          end_time: nextMonday.toISOString().split('T')[0]
        }
      });
      
      const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
      
      console.log('=' .repeat(60));
      console.log('✅ RESPONSE RECEIVED!');
      console.log('=' .repeat(60));
      console.log(`\nResponse Time: ${elapsed} seconds\n`);
      
      // Parse and display results
      if (typeof result === 'string') {
        try {
          const parsed = JSON.parse(result);
          if (Array.isArray(parsed)) {
            console.log(`📊 RESULTS: Found ${parsed.length} events for next week\n`);
            
            if (parsed.length > 0) {
              console.log('Your meetings:');
              parsed.forEach((event, idx) => {
                console.log(`\n${idx + 1}. ${event.summary || event.title || 'Untitled Event'}`);
                if (event.start) {
                  console.log(`   📅 ${new Date(event.start.dateTime || event.start.date).toLocaleString()}`);
                }
                if (event.location) {
                  console.log(`   📍 ${event.location}`);
                }
              });
            }
          } else if (parsed.events) {
            console.log(`📊 RESULTS: Found ${parsed.events.length} events for next week`);
          } else {
            console.log('Response:', JSON.stringify(parsed, null, 2));
          }
        } catch (e) {
          console.log('Raw Response:', result);
        }
      } else {
        console.log('Response:', JSON.stringify(result, null, 2));
      }
      
      console.log('\n' + '=' .repeat(60));
      console.log('🎉 MCP INQUIRY DEMONSTRATION COMPLETE!');
      console.log('=' .repeat(60));
      console.log('\nThis is YOUR REAL calendar data from Google Calendar!');
      console.log('The agent in AnythingLLM will get this exact same data.\n');
      
    } catch (error) {
      console.log('❌ Error calling MCP tool:', error.message);
      console.log('\nThis might mean:');
      console.log('1. Your Zapier OAuth token needs refresh');
      console.log('2. Calendar permissions need to be granted');
      console.log('3. Network connectivity issue');
      console.log('\nError details:', error);
    }
    
  } catch (error) {
    console.error('❌ Fatal Error:', error.message);
    console.error(error.stack);
  }
  
  process.exit(0);
}

// Run the demonstration
console.log('Starting MCP Calendar Demonstration...\n');
demonstrateMCPInquiry();