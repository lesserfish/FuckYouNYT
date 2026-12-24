const ACROSS = 0;
const DOWN = 1;

// True when the main input is a finger (phones, tablets). mobile.css uses the
// same query to decide when the on-screen keyboard is visible.
const TOUCH_SCREEN = window.matchMedia('(pointer: coarse)');

class CrosswordStore {
    constructor() {
        const page = window.location.pathname.split('/').pop();
        
        this.puzzle = "mini";
        if (page === 'index.html' || page === "index.html") {
          this.puzzle = "mini";
        } else if (page === 'midi.html' || page === "midi") {
          this.puzzle = "midi";
        }
        this.data = null;
        this.loaded = false;
        this.direction = ACROSS;
        this.currentCell = -1;
        this.clueCells = [];
        this.gameOver = false;
    }

    async loadData() {
        try {
            const params = new URLSearchParams(window.location.search);
            const puzzle = params.get('puzzle');
    
            const file = puzzle
                ? `older/${this.puzzle}_${puzzle}.json`
                : `./${this.puzzle}.json`; 
    
            const response = await fetch(file, {
                headers: {
                    'Accept': 'application/json',
                }
            });
    
            if (!response.ok) {
                console.error(`Request Puzzle does not exist. Going to the current puzzle.`);

                const url = new URL(window.location.href);
                url.searchParams.delete("puzzle");
                window.location.href = url.href;

                return;

            }
    
            this.data = await response.json();
            this.loaded = true;
    
        } catch (error) {
            console.error('Failed to load crossword data:', error);
            throw error;
        }
    }
    
    async initialize(){
        this.fillHTML()
        this.createCallbacks();
        this.createTouchDock();
    }

    fillHTML() {
        this.fillMetadata();
        this.fillPuzzle();
        this.fillHints();
    }

    fillMetadata() {
        // Change Title
        $('title[data-testid="page-title"]').text( new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric'
        }).replace(/(\d+)/, (_, day) => day + (['th','st','nd','rd'][parseInt(day)%10] || 'th')) + " The Mini puzzle — The New York Times" );

        // Fills date
        $('.xwd__details--date').text(new Date(this.data.publicationDate+ 'T00:00:00').toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'}).replace(/(\d+)/, (_, day) => day + (['th','st','nd','rd'][parseInt(day)%10] || 'th')));
        // Fills constructor
        $('.xwd__details--byline span').text(this.data.constructors[0]);

        // Menu buttons
        const $toolbar = $(".xwd__toolbar--expandedMenu");

        // Button click (toggle its own menu)
        $toolbar.on("click", ".xwd__tool--button > button", function (e) {
          e.stopPropagation();

          const $menu = $(this).siblings(".xwd__menu--container");
          const isVisible = $menu.css("visibility") === "visible";

          // Hide all menus first
          $(".xwd__menu--container").css("visibility", "hidden");

          // Toggle: if not visible, show it
          if (!isVisible) {
            $menu.css("visibility", "visible");
          }
        });

        // Click outside: close everything
        $(document).on("click", function (e) {
          if (!$(e.target).closest(".xwd__tool--button").length) {
            $(".xwd__menu--container").css("visibility", "hidden");
          }
        });
    }

    fillPuzzle(){
        const svgContent = this.data.body[0].SVG;

        var svgObject = this.createBoardFromJSON(svgContent, 'http://www.w3.org/2000/svg');

        // Add the SVG to the div
        
        $('.xwd__board--content').append(svgObject);
        
        // Fill with context
        this.fillBoardContext();
    }

    fillBoardContext(){
            const classInstance = this;
            const cellsGroup = $('g[data-group="cells"]');
            const cellGroups = cellsGroup.children('g');

            cellGroups.each(function(index) {
                const $rect = $(this).find('rect').first();
                var cellID = index;

                // add id to the rect.
                $rect.attr('id', `cell-id-${cellID}`);

                // Add click functionality
                $(this).attr('g_cell_id', cellID);
                $(this).css('pointer-events', 'all');
                $(this).on('click', function() {
                    var target = $(event.currentTarget);
                    classInstance.handleRectClick(target);
                });
            });
    }

    createBoardFromJSON(jsonObj, namespace) {
        const isSVG = ['svg', 'g', 'defs', 'line', 'polygon', 'circle', 'rect', 'path', 'text'].includes(jsonObj.name);
        const elementNS = isSVG ? 'http://www.w3.org/2000/svg' : namespace;
        
        let $element;
        if (elementNS) {
            // Create element with namespace
            $element = $(document.createElementNS(elementNS, jsonObj.name));
        } else {
            $element = $('<' + jsonObj.name + '>');
        }
        
        // Add attributes
        if (jsonObj.attributes) {
            jsonObj.attributes.forEach(attr => {
                $element.attr(attr.name, attr.value);
            });
        }
        
        // Add styles
        if (jsonObj.styles) {
            const styles = {};
            jsonObj.styles.forEach(style => {
                styles[style.name] = style.value;
            });
            $element.css(styles);
        }
        
        // Add content
        if (jsonObj.content) {
            $element.text(jsonObj.content);
        }
        
        // Recursively process children
        if (jsonObj.children) {
            jsonObj.children.forEach(child => {
                const $childElement = this.createBoardFromJSON(child, elementNS);
                $element.append($childElement);
            });
        }
        
        return $element;
    }

    fillHints(){
        // Fill Across Hints

        var hintCount = this.data.body[0].clueLists[0].clues.length;
        for(var index = 0; index < hintCount; index++){
            var clueID = this.data.body[0].clueLists[0].clues[index];
            var clue = this.data.body[0].clues[clueID];

            const listItem = $(`
                <li class="xwd__clue--li" data-direction="0" data-position="${clueID}" id="clue-id-${clueID}">
                  <span class="xwd__clue--label">${clue.label}</span>
                  <span class="xwd__clue--text xwd__clue-format">${clue.text[0].plain}</span>
                </li>
                `);
                
            // Use arrow function or bind to preserve context
            listItem.on('click', (event) => {
                    var target = $(event.currentTarget);
                    this.handleHintClick(target)
                });
            
            // Append the list item to the ordered list
            $('.xwd__clue-list--list.xwd__clue-list--obscured').eq(0).append(listItem);

            // TODO: ADD CLICK FUNCTIONALITY TO THIS ENTRY.
        }

        // Fill Down hints
        var hintCount = this.data.body[0].clueLists[1].clues.length;
        for(var index = 0; index < hintCount; index++){
            var clueID = this.data.body[0].clueLists[1].clues[index];
            var clue = this.data.body[0].clues[clueID];

            const listItem = $(`
                <li class="xwd__clue--li" data-direction="1" data-position="${clueID}" id="clue-id-${clueID}">
                  <span class="xwd__clue--label">${clue.label}</span>
                  <span class="xwd__clue--text xwd__clue-format">${clue.text[0].plain}</span>
                </li>
                `);
                
            // Use arrow function or bind to preserve context
            listItem.on('click', (event) => {
                    var target = $(event.currentTarget);
                    this.handleHintClick(target)
                });
            
            // Append the list item to the ordered list
            $('.xwd__clue-list--list.xwd__clue-list--obscured').eq(1).append(listItem);
            
            // TODO: ADD CLICK FUNCTIONALITY TO THIS ENTRY.
        }

        // Make all hints visible

        $('.xwd__clue-list--list.xwd__clue-list--obscured').removeClass('xwd__clue-list--obscured');
    }

    handleHintClick(target) {
        var direction = target.data("direction");
        var clueID = target.data("position");

        // Select the current hint
        $('ol.xwd__clue-list--list li').removeClass('xwd__clue--selected');
        $(target).addClass('xwd__clue--selected')

        // Highlight the associated squares.
        $('[id^="cell-id-"]').removeClass('xwd__cell--highlighted');

        var clue = this.data.body[0].clues[clueID];
        var cells = clue.cells;

        for(var i = 0; i < cells.length; i++){
            var cellID = cells[i];
            $(`#cell-id-${cellID}`).addClass('xwd__cell--highlighted');
        }

        // Select the first (empty) square of the hint
        var currentCell = cells[0];

        for(var i = 0; i < cells.length; i++){
            var cellID = cells[i];
            var cellContent = this.getCellText(cellID);
            if(cellContent.length == 0){
                currentCell = cellID;
                break;
            }
        }

        this.currentCell = currentCell;
        $('[id^="cell-id-"]').removeClass('xwd__cell--selected');
        $(`#cell-id-${currentCell}`).addClass('xwd__cell--selected');

        this.clueCells = cells;
        this.direction = direction;

        this.updateTouchClue();
    }

    handleRectClick(target){
        var target = target;
        var cellID = $(target).attr("g_cell_id");
        const rect = $(target).find('rect').first();

        var cellInfo = this.data.body[0].cells[cellID];

        if(Object.keys(cellInfo).length != 0){

            if(this.currentCell == cellID) {
                if(this.direction == ACROSS){
                    this.direction = DOWN;
                } else {
                    this.direction = ACROSS;
                }
            }

            this.currentCell = cellID;
            this.highlightCell(cellID);
        }
    }

    getCellText(cellID){
        var target = $(`g[g_cell_id="${cellID}"]`);
        const textElements = target.find('text');

        
        let targetTextElement;
        if (textElements.length == 0){
            console.error("Failed to find cell")
            return "";
        }

        if (textElements.length >= 2) {
            targetTextElement = textElements.eq(1); // Get the second text element
        } else if (textElements.length === 1) {
            targetTextElement = textElements.eq(0); // Get the first (and only) text element
        } 

        return targetTextElement.text();

    }

    setCellText(cellID, char){
        var target = $(`g[g_cell_id="${cellID}"]`);
        const textElements = target.find('text');

        
        let targetTextElement;
        if (textElements.length == 0){
            console.error("Failed to find cell")
            return;
        }

        if (textElements.length >= 2) {
            targetTextElement = textElements.eq(1); // Get the second text element
        } else if (textElements.length === 1) {
            targetTextElement = textElements.eq(0); // Get the first (and only) text element
        } 

        targetTextElement.text(char);

        $(`#cell-id-${cellID}`).removeClass('xwd__assistance--wrong');
        $(`#cell-id-${cellID}`).removeClass('xwd__assistance--confirmed');
    }

    handleKeyDown(event){
        if(this.currentCell > -1){
            var char = event.key.toUpperCase();
            this.setCellText(this.currentCell, char);
            this.grayoutClues();
            this.nextCell();

            this.checkGameOver();
        }
    }

    handleBackspace(){
        if(this.currentCell > -1){
            this.setCellText(this.currentCell, "");
            this.grayoutClues();
            this.previousCell();
        }
    }

    grayoutClues(){
        var clues = this.data.body[0].clues;
        clues.forEach((clue, clueID) => {
            var clueCells = clue.cells;
            var complete = true;
            for(const cell of clueCells){
                var cellText = this.getCellText(cell);
                if(cellText.length == 0) {
                    complete = false;
                    break;
                }
            }
            if(complete){
                $(`#clue-id-${clueID}`).addClass('xwd__clue--filled');
            } else {
                $(`#clue-id-${clueID}`).removeClass('xwd__clue--filled');
            }
        });

    }

    nextCell(){
        const mod = (a, b) => ((a % b) + b) % b;
        var dimensions = this.data.body[0].dimensions;
        if(this.clueCells.length > 0){
            var currentIndex = this.clueCells.findIndex(cell => cell == this.currentCell);
            var nextIndex = mod((currentIndex + 1), this.clueCells.length)
            var nextCellID = this.clueCells[nextIndex];
            
            // Skip cells until you find one that is empty
            for(var i = 0; i < this.clueCells.length; i++){
                var possibleCellIndex = mod( (nextIndex + i), this.clueCells.length);
                var possibleCellID = this.clueCells[possibleCellIndex];
                var possibleCellContent = this.getCellText(possibleCellID);

                if(possibleCellContent.length == 0){
                    nextCellID = possibleCellID;
                    break;
                }
            }

            this.currentCell = nextCellID;
            this.highlightCell(nextCellID);
        }
    }

    previousCell(){
        const mod = (a, b) => ((a % b) + b) % b;
        var dimensions = this.data.body[0].dimensions;
        if(this.clueCells.length > 0){
            var currentIndex = this.clueCells.findIndex(cell => cell == this.currentCell);
            var nextIndex = mod((currentIndex - 1), this.clueCells.length)
            var nextCellID = this.clueCells[nextIndex];
            
            this.currentCell = nextCellID;
            this.highlightCell(nextCellID);
        }
    }

    highlightCell(cellID){
        var rect = $(`#cell-id-${cellID}`);
        var cellInfo = this.data.body[0].cells[cellID];

        // Highlight selected cell
        $('[id^="cell-id-"]').removeClass('xwd__cell--selected');
        $(rect).addClass('xwd__cell--selected');

        // Highlight clues
        // Some cells belong to one word only. If there is no clue in the current
        // direction, switch to the direction the cell does have.
        const clues = this.data.body[0].clues;
        const directionName = this.direction == DOWN ? 'Down' : 'Across';
        const cellClue = cellInfo.clues.find(id => clues[id].direction === directionName) ?? cellInfo.clues[0];
        this.direction = clues[cellClue].direction === 'Down' ? DOWN : ACROSS;

        $('ol.xwd__clue-list--list li').removeClass('xwd__clue--selected');
        $(`#clue-id-${cellClue}`).addClass('xwd__clue--selected');

        // Highlight clue cells
        var clueCells = this.data.body[0].clues[cellClue].cells;
        this.clueCells = clueCells;

        $('[id^="cell-id-"]').removeClass('xwd__cell--highlighted');

        for(var i = 0; i < clueCells.length; i++){
            var clueCellID = clueCells[i];
            $(`#cell-id-${clueCellID}`).addClass('xwd__cell--highlighted');
        }

        this.updateTouchClue();
    }

    // Clue bar and on-screen keyboard for touch screens. It is always built, and
    // mobile.css shows it only when the pointer is a finger. Physical keyboards
    // keep working through the keydown handler in createCallbacks().
    createTouchDock(){
        const key = (char, alt = '') =>
            `<button type="button" class="touch-key" data-key="${char}" data-alt="${alt}"><span>${char}</span></button>`;
        const row = (chars, alts = '') => [...chars].map((char, i) => key(char, alts[i])).join('');

        const $dock = $(`
            <div class="touch-dock">
                <div class="touch-clue">
                    <button type="button" class="touch-clue__arrow" data-step="-1" aria-label="Previous clue">&lsaquo;</button>
                    <button type="button" class="touch-clue__text" aria-live="polite"></button>
                    <button type="button" class="touch-clue__arrow" data-step="1" aria-label="Next clue">&rsaquo;</button>
                </div>
                <div class="touch-keyboard">
                    <div class="touch-keyboard__row">${row('QWERTYUIOP', '1234567890')}</div>
                    <div class="touch-keyboard__row">${row('ASDFGHJKL')}</div>
                    <div class="touch-keyboard__row">
                        <button type="button" class="touch-key touch-key--wide" data-action="numbers" aria-label="Numbers"><span>123</span></button>
                        ${row('ZXCVBNM')}
                        <button type="button" class="touch-key touch-key--wide" data-action="backspace" aria-label="Delete"><span><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/></svg></span></button>
                    </div>
                </div>
            </div>
        `);
        $('body').append($dock);

        // Keep focus where it is, so that a tap never leaves a key focused.
        $dock.on('mousedown', (event) => event.preventDefault());

        // Type on pointerdown rather than click: when two thumbs overlap, browsers
        // drop the second click and the letter would be lost.
        $dock.on('pointerdown', '.touch-key', (event) => {
            if (event.button === 0) {
                this.pressTouchKey($(event.currentTarget));
            }
        });
        // Screen readers send a click with no pointer press before it (detail 0).
        $dock.on('click', '.touch-key', (event) => {
            if (event.detail === 0) {
                this.pressTouchKey($(event.currentTarget));
            }
        });

        $dock.on('click', '.touch-clue__arrow', (event) => {
            this.stepClue($(event.currentTarget).data('step'));
        });
        // Tapping the clue does the same as tapping the selected cell again.
        $dock.on('click', '.touch-clue__text', () => {
            if (this.currentCell > -1) {
                this.handleRectClick($(`g[g_cell_id="${this.currentCell}"]`));
            }
        });

        // On phones the clue lists sit below the board: go back up to it once a
        // clue is picked.
        $('.xwd__clue-list--list').on('click', 'li', () => {
            if (TOUCH_SCREEN.matches) {
                $('.xwd__board')[0].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });

        // An open reveal/check menu would cover the board on a small screen.
        $('.xwd__menu--container').on('click', 'button', () => {
            if (TOUCH_SCREEN.matches) {
                $('.xwd__menu--container').css('visibility', 'hidden');
            }
        });

        // Start on the first clue, so that the keyboard works right away.
        if (TOUCH_SCREEN.matches) {
            this.stepClue(1);
        }
    }

    pressTouchKey($key){
        $key.addClass('touch-key--pressed');
        setTimeout(() => $key.removeClass('touch-key--pressed'), 120);

        const action = $key.attr('data-action');
        if (action === 'backspace') {
            this.handleBackspace();
        } else if (action === 'numbers') {
            this.toggleTouchNumbers($key);
        } else {
            this.handleKeyDown({ key: $key.attr('data-key') });
        }
    }

    // Swaps the top row between QWERTYUIOP and 1234567890.
    toggleTouchNumbers($toggle){
        $('.touch-key[data-alt!=""][data-alt]').each(function() {
            const char = $(this).attr('data-alt');
            $(this).attr({ 'data-alt': $(this).attr('data-key'), 'data-key': char });
            $(this).find('span').text(char);
        });
        const showingNumbers = $toggle.text() === '123';
        $toggle.attr('aria-label', showingNumbers ? 'Letters' : 'Numbers');
        $toggle.find('span').text(showingNumbers ? 'ABC' : '123');
    }

    // Moves to the next (1) or previous (-1) clue, going through Across then Down.
    stepClue(step){
        const $clues = $('ol.xwd__clue-list--list li');
        const current = $clues.index($('.xwd__clue--selected'));
        const next = current === -1 ? 0 : (current + step + $clues.length) % $clues.length;
        this.handleHintClick($clues.eq(next));
    }

    // Copies the selected clue into the clue bar.
    updateTouchClue(){
        const $clue = $('ol.xwd__clue-list--list li.xwd__clue--selected');
        const label = $clue.find('.xwd__clue--label').text() + (this.direction == DOWN ? 'D' : 'A');
        const text = $clue.find('.xwd__clue--text').text();

        $('.touch-clue__text')
            .empty()
            .append($('<span class="touch-clue__label">').text(label), document.createTextNode(text))
            .toggleClass('touch-clue__text--long', text.length > 70);
    }
    
    async goToRandomPuzzle(){
        try {
            const file = `older/${this.puzzle}_list.csv`;
    
            const response = await fetch(file, {
                headers: {
                    'Accept': 'text/csv',
                }
            });
    
            if (!response.ok) {
                console.error(`Failed to get random puzzle...`);

                const url = new URL(window.location.href);
                url.searchParams.delete("puzzle");
                window.location.href = url.href;
                return;
            }

            
            const csvText = await response.text();
            const lines = [...new Set(
                csvText
                    .split(/\r?\n/)
                    .slice(1)
                    .map(line => line.trim())
                    .filter(Boolean)
            )];

            const datestr = lines[Math.floor(Math.random() * lines.length)];

            const url = new URL(window.location.href);
            url.searchParams.set("puzzle", datestr);
            window.location.href = url.href;
        }
        catch (error) {
            console.error('Failed going to a random puzzle:', error);
            throw error;
        }
    }
    goToPuzzle(puzzle){
        var date = new Date(this.data.publicationDate+ 'T00:00:00');

        if(puzzle == 1){
            date.setDate(date.getDate() + 1);
        }
        else if(puzzle == -1){
            date.setDate(date.getDate() - 1);
        }

        const formatter = new Intl.DateTimeFormat('en-CA', {
          year: '2-digit',
          month: '2-digit',
          day: '2-digit'
        });
        
        const datestr = formatter.format(date).replaceAll('-', '_');

        const url = new URL(window.location.href);
        url.searchParams.set("puzzle", datestr);
        window.location.href = url.href;
    }

    createCallbacks(){
        var classInstance = this;
        $(document).on('keydown', function(e) {
            if (e.key.length === 1) {
                classInstance.handleKeyDown(e);
            }
            if (e.key === 'Backspace') {
                classInstance.handleBackspace(); // Allow backspace to work normally
            }
        })   
        $('#previous-puzzle').on('click', function() {
            classInstance.goToPuzzle(-1);
        });
        $('#next-puzzle').on('click', function() {
            classInstance.goToPuzzle(1);
        });
        $('#random-puzzle').on('click', async function() {
            await classInstance.goToRandomPuzzle();
        });
        $('#check-square').on('click', function() { 
            classInstance.assistCheckCurrentSquare();
        });
        $('#check-word').on('click', function() {
            classInstance.assistCheckCurrentWord();
        });
        $('#check-puzzle').on('click', function() {
            classInstance.assistCheckPuzzle();
        });


        $('#reveal-square').on('click', function() { 
            classInstance.assistRevealCurrentSquare();
            classInstance.grayoutClues();
        });
        $('#reveal-word').on('click', function() { 
            classInstance.assistRevealCurrentWord();
            classInstance.grayoutClues();
        });
        $('#reveal-puzzle').on('click', function() { 
            classInstance.assistRevealPuzzle();
            classInstance.grayoutClues();
        });
    }

    assistRevealCurrentSquare() {
        if (this.currentCell > -1){
            this.assistRevealSquare( this.currentCell );
        }
        this.grayoutClues();
    }
    assistRevealCurrentWord() {
        for(var i = 0; i < this.clueCells.length; i++) {
            this.assistRevealSquare(this.clueCells[i]);
        }
    }

    assistRevealSquare(cellID) {
        var cellInfo = this.data.body[0].cells[cellID];
        var correctText = cellInfo.answer;
        this.setCellText(cellID, correctText);
        this.assistCheckSquare(cellID);

        this.checkGameOver();
    }

    assistRevealPuzzle() {
        var allCells = this.data.body[0].cells;
        for(var i = 0; i < allCells.length; i++) {
            var cellInfo = allCells[i];
            if(Object.keys(cellInfo).length != 0){
                this.assistRevealSquare(i);
            }
        }
    }

    assistCheckSquare(cellID) {
        if( this.checkSquare(cellID) ) {
            $(`#cell-id-${cellID}`).addClass('xwd__assistance--confirmed');
            $(`#cell-id-${cellID}`).removeClass('xwd__assistance--wrong');
        } else {
            $(`#cell-id-${cellID}`).addClass('xwd__assistance--wrong');
            $(`#cell-id-${cellID}`).removeClass('xwd__assistance--confirmed');
        }
        
    }

    assistCheckPuzzle() {
        var allCells = this.data.body[0].cells;
        for(var i = 0; i < allCells.length; i++) {
            var cellInfo = allCells[i];
            if(Object.keys(cellInfo).length != 0){
                this.assistCheckSquare(i);
            }
        }
    }
    assistCheckCurrentWord() {
        for(var i = 0; i < this.clueCells.length; i++) {
            this.assistCheckSquare(this.clueCells[i]);
        }
    }

    checkSquare(cellID) {
        var cellInfo = this.data.body[0].cells[cellID];
        var cellText = this.getCellText(cellID);
        var correctText = cellInfo.answer;

        return (cellText == correctText) 
    }

    assistCheckCurrentSquare() {
        if(this.currentCell > -1){
            this.assistCheckSquare(this.currentCell)
        }
    }

    isPuzzleDone(){
        var allCells = this.data.body[0].cells;
        for(var i = 0; i < allCells.length; i++) {
            var cellInfo = allCells[i];
            if(Object.keys(cellInfo).length != 0){
                if( ! this.checkSquare(i) ){
                    return false;
                }
            }
        }
        return true;
    }

    checkGameOver(){
        if( !this.gameOver) {
            if( this.isPuzzleDone() ){
                this.gameOver = true;
                alert("Game Over!")
            }
        }
    }
}

(async () => {
    const crosswordStore = new CrosswordStore();
    await crosswordStore.loadData();
    await crosswordStore.initialize();
})();

