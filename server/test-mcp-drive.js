#!/usr/bin/env node
// Test Google Drive MCP - MTO Folder Query

const MCPCompatibilityLayer = require('./utils/MCP');

async function testGoogleDriveMTO() {
  console.log('=' .repeat(60));
  console.log('🗂️  GOOGLE DRIVE MCP TEST - MTO FOLDER');
  console.log('=' .repeat(60));
  console.log('\n');
  
  try {
    // Initialize MCP
    console.log('1. Initializing MCP...');
    const mcp = new MCPCompatibilityLayer();
    
    // Boot servers
    console.log('2. Starting MCP servers...');
    await mcp.bootMCPServers();
    
    // Get Google Drive MCP
    const driveMcp = mcp.mcps.googledrive;
    
    if (!driveMcp) {
      console.log('❌ Google Drive MCP not available');
      process.exit(1);
    }
    
    console.log('✅ Google Drive MCP Connected!\n');
    
    // First, try to find the MTO folder
    console.log('3. Searching for MTO folder...');
    console.log('   Tool: google_drive_find_a_folder');
    console.log('   Query: "MTO"\n');
    
    try {
      console.log('   Sending request (this may take a while)...');
      
      // Increase timeout by wrapping in Promise.race
      const findFolderPromise = driveMcp.callTool({
        name: 'google_drive_find_a_folder',
        arguments: {
          instructions: 'Find folder named MTO',
          title: 'MTO'
        }
      });
      
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Custom timeout after 120 seconds')), 120000)
      );
      
      const folderResult = await Promise.race([findFolderPromise, timeoutPromise]);
      
      console.log('\n📁 Folder Search Result:');
      console.log(JSON.stringify(folderResult, null, 2));
      
      // If folder found, try to list files
      console.log('\n4. Listing files in MTO folder...');
      console.log('   Tool: google_drive_retrieve_files_from_google_drive');
      
      const filesPromise = driveMcp.callTool({
        name: 'google_drive_retrieve_files_from_google_drive',
        arguments: {
          instructions: 'List all files in the MTO folder',
          customQuery: '"MTO" in parents'
        }
      });
      
      const filesResult = await Promise.race([filesPromise, timeoutPromise]);
      
      console.log('\n📄 Files in MTO Folder:');
      if (typeof filesResult === 'string') {
        try {
          const parsed = JSON.parse(filesResult);
          console.log(JSON.stringify(parsed, null, 2));
        } catch {
          console.log(filesResult);
        }
      } else {
        console.log(JSON.stringify(filesResult, null, 2));
      }
      
    } catch (error) {
      console.log('\n❌ Error:', error.message);
      
      // Try simpler approach
      console.log('\n5. Trying alternative: google_drive_find_a_file with MTO query...');
      
      try {
        const searchResult = await driveMcp.callTool({
          name: 'google_drive_find_a_file',
          arguments: {
            instructions: 'Search for files with MTO in the name',
            title: 'MTO'
          }
        });
        
        console.log('\n📊 Search Results:');
        console.log(JSON.stringify(searchResult, null, 2));
        
      } catch (searchError) {
        console.log('❌ Alternative search also failed:', searchError.message);
      }
    }
    
  } catch (error) {
    console.error('\n❌ Fatal Error:', error.message);
    console.error(error.stack);
  }
  
  console.log('\n' + '=' .repeat(60));
  console.log('Test complete!');
  console.log('=' .repeat(60));
  
  process.exit(0);
}

// Run test
console.log('Starting Google Drive MCP Test...\n');
testGoogleDriveMTO();