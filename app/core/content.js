// Lessons and public puzzles. Every position is checked by tests/unit/content.test.mjs.
export const PUZZLES = {
  'castle-v1': { title: 'Is the e5 pawn free?', moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4', ask: 'Is the e5 pawn free?', next: 'fork-v1', side: 'w' },
  'fork-v1': { title: 'One knight, two targets', moves: 'd4 d5 Bf4 Nf6 Nc3 e6 Nb5 a6 Nxc7+', ask: 'White just played Nxc7+. Which two black pieces should worry most?', attacker: 'c7', side: 'w', next: 'mate-v1',
    after: 'The knight checks the king and attacks the rook. Black can take the knight with the queen, but then the bishop on f4 takes the queen.' },
  'mate-v1': { title: 'Nowhere to run', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', ask: 'White to move. Can you finish the game in one?', accept: ['Rd8#'], side: 'w', next: 'castle-v1',
    after: 'The king is trapped behind its own pawns. That is called a back-rank mate.' },
};

const L = (id, level, group, title, fen, ask, accept, why, hint, tag) => ({ id, level, group, title, fen, ask, accept, why, hint, tag });
export const LESSONS = [
  L('rook', 1, 'First moves', 'How the rook moves', '8/8/8/4p3/8/8/4R3/K6k w - - 0 1', 'Rooks slide in straight lines. Take the pawn.', ['Rxe5'], 'The rook slid up the e-file and took the pawn.', 'Look straight up the file.', 'movement'),
  L('knight', 1, 'First moves', 'How the knight jumps', '7k/8/8/5p2/8/4N3/8/K7 w - - 0 1', 'Knights move in an L. Take the pawn in one jump.', ['Nxf5'], 'Two squares up and one across. Knights can jump over other pieces.', 'Two up, one across.', 'movement'),
  L('check', 1, 'First moves', 'Answer a check', '4r2k/8/8/8/8/8/3B4/4K3 w - - 0 1', 'Your king is in check from the rook. Block it with your bishop.', ['Be3'], 'A check can be blocked, escaped or captured. You blocked it.', 'Put the bishop between the rook and the king.', 'check'),
  L('mate', 1, 'First moves', 'Checkmate', '6k1/5ppp/8/8/8/8/8/K3R3 w - - 0 1', 'Give a check that the king cannot escape.', ['Re8#'], 'The king is attacked and has no way out. That is checkmate.', 'The black king cannot move up. Use its back row.', 'mate'),
  L('stalemate', 1, 'First moves', 'Avoid stalemate', '7k/8/6K1/8/8/8/5Q2/8 w - - 0 1', 'Win now, but be careful: Qf7 would leave Black with no legal move and no check, which is a draw. Find the mate.', ['Qf8#'], 'Always check that your opponent has a legal move, unless it is checkmate.', 'Give check along the back row.', 'mate'),
  L('castle', 1, 'Special moves', 'Castling', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'Move the king two squares towards a rook. The rook hops over. Try it.', ['O-O', 'O-O-O'], 'It is one move for two pieces. Neither may have moved before, the path must be clear, and the king may not cross an attacked square.', 'Move the king from e1 to g1 or c1.', 'king safety'),
  L('promote', 1, 'Special moves', 'Promotion', '8/P6k/8/8/8/8/8/K7 w - - 0 1', 'A pawn that reaches the last row becomes a new piece. Make a queen.', ['a8=Q'], 'The pawn is now a queen.', 'Push the a-pawn.', 'promotion'),
  L('underpromote', 2, 'Special moves', 'Not always a queen', '8/2P1k3/1q6/8/8/8/8/7K w - - 0 1', 'Which piece should this pawn become to win the queen?', ['c8=N+'], 'As a knight it checks the king and attacks the queen at once.', 'Which piece jumps?', 'promotion'),
  L('enpassant', 1, 'Special moves', 'En passant', '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', 'Black just pushed the pawn two squares, right past yours. Capture it as if it had moved one.', ['exd6'], 'En passant is only allowed on the very next move.', 'Move your pawn diagonally to d6.', 'en passant'),
  L('loose', 2, 'Tactics', 'Loose pieces', 'r3k3/8/8/3b4/8/8/8/3RK3 w - - 0 1', 'One black piece is attacked and has no defender. Take it.', ['Rxd5'], 'A piece with no defender is called loose. Look for them every move.', 'Look up the d-file.', 'loose pieces'),
  L('fork', 2, 'Tactics', 'The fork', 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Attack the king and the rook with one jump.', ['Nc7+'], 'The king has to move, so the rook falls.', 'Find a square from which the knight hits e8 and a8.', 'forks'),
  L('pin', 2, 'Tactics', 'The pin', '4k3/8/2n5/8/8/8/6P1/5BK1 w - - 0 1', 'Line your bishop up so the knight cannot move without exposing its king.', ['Bb5'], 'The knight is pinned: moving it would leave the king in check.', 'Use the diagonal that ends on e8.', 'pins'),
  L('skewer', 2, 'Tactics', 'The skewer', '7q/8/8/8/3k4/8/8/2B3K1 w - - 0 1', 'Check the king so that the queen behind it is lost.', ['Bb2+'], 'A skewer is a pin in reverse: the bigger piece is in front and must move.', 'The king and queen share a diagonal.', 'skewers'),
  L('discover', 2, 'Tactics', 'Discovered attack', '4k3/8/8/8/4N3/8/q7/4RK2 w - - 0 1', 'Move the knight to open a check from the rook, and hit the queen too.', ['Nc3+'], 'The rook gives check while the knight attacks the queen. Black cannot save both.', 'Which knight move attacks a2?', 'discovered attacks'),
  L('develop', 2, 'Openings', 'Develop with a purpose', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Bring out a knight or a bishop.', ['Nf3', 'Nc3', 'Bc4', 'Bb5'], 'Bring pieces out towards the centre before moving the same one twice. Nf3 also attacks the pawn on e5.', 'Start with the kingside knight.', 'development'),
  L('kingsafe', 2, 'Openings', 'Get the king safe', 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'Your kingside is clear. Make your king safe.', ['O-O'], 'The king leaves the open centre and the rook joins the game.', 'Two pieces move at once.', 'king safety'),
  L('opposition', 3, 'Endgames', 'Escort the pawn', '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', 'Your king is in front of the pawn. Which step lets the pawn through?', ['Kd6', 'Kf6'], 'Stepping to the side controls e7 and the square beside it, so the pawn walks in.', 'Step sideways, but stay on the sixth row.', 'endgames'),
  L('candidates', 3, 'Choosing moves', 'Compare candidate moves', 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'Compare Nxe5, Nxd4, c3 and O-O. Play one that does not walk into a double attack.', ['Nxd4', 'c3', 'O-O'], 'All three keep White comfortable. Nxe5 allows Qg5, which hits e5 and g2 together.', 'What does the black queen see from g5?', 'candidate moves'),
];

export const GLOSSARY = {
  fork: 'A fork is one piece attacking two targets at once.', 'double attack': 'A double attack makes two threats with one move. Your opponent can usually stop only one.',
  pin: 'A pinned piece cannot move without exposing something more valuable behind it.', skewer: 'A skewer attacks a valuable piece that must move, and wins the one behind it.',
  discovered: 'In a discovered attack, one piece moves away and opens the line of another.', stalemate: 'Stalemate means no legal moves, but no check. It is a draw.', checkmate: 'Checkmate means the king is in check and cannot escape. The game is over.',
  'en passant': 'If a pawn moves two squares and lands beside yours, you may take it as if it had moved one. Only on the very next move.',
  castling: 'The king moves two squares towards a rook, and the rook hops over it. Neither may have moved, the path must be clear, and the king cannot be in, cross or enter check.',
  promotion: 'A pawn that reaches the last row becomes a queen, rook, bishop or knight.', development: 'Development means bringing your pieces out to useful squares early.', opposition: 'Kings are in opposition when they face each other with one square between. The side that must move gives way.', loose: 'A loose piece has no defender, which makes it a target.',
  pawn: 'A pawn moves one square forward, or two from its first row. It captures diagonally.', knight: 'A knight moves in an L and can jump over pieces.', bishop: 'A bishop moves diagonally, any distance.', rook: 'A rook moves in straight lines, any distance.', queen: 'A queen moves like a rook and a bishop combined.', king: 'A king moves one square in any direction, but never into check.',
};
