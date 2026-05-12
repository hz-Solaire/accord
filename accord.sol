// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./PascalToken.sol";


contract Accord {

    

    address public admin;
    PascalToken public token;


    uint256 public constant POST_COST    = 1 * 10 ** 18;  
    uint256 public constant REPLY_COST   = 5 * 10 ** 17; 
    uint256 public constant VOTE_COST    = 25 * 10 ** 16; 
    uint256 public postCount;

    // ---------------------------------------------------------------

    struct User {
        bool registered;   
        string username;    
    }

    struct Post {
        uint256 postID;             
        address author;         
        string content;         
        uint256 timestamp;      
        int256 score;         //upvote - downvote  
        uint256 replyCount;     
    }

    struct Reply {
        address author;     
        string content;    
        uint256 timestamp;  
        int256 score;       
    }

    // ---------------------------------------------------------------

    mapping(address => User) public users; //map wallet to user
    mapping(string => bool) public usernameTaken; //tracks whether username was taken
    mapping(uint256 => Post) public posts; //map postID to post

    // Maps post ID to list of its replies
    mapping(uint256 => Reply[]) public replies; //map postID to list of replies

    mapping(uint256 => mapping(address => bool)) public hasVoted; //checks if wallet has already voted.


    // ---------------------------------------------------------------

    event UserRegistered(address indexed user, string username);
    event PostCreated(uint256 indexed postId, address indexed author, string content);
    event ReplyCreated(uint256 indexed postId, address indexed author, string content);
    event Upvoted(uint256 indexed postId, address indexed voter);
    event Downvoted(uint256 indexed postId, address indexed voter);


    // ---------------------------------------------------------------

    constructor(address tokenAddress) {
        admin = msg.sender;
        token = PascalToken(tokenAddress);
    }

    // ---------------------------------------------------------------

    modifier hasRegistered() {
        require(users[msg.sender].registered, "You must have an Accord account.");
        _;
    }

    modifier hasBalance(uint256 amount) {
        require(token.balanceOf(msg.sender) >= amount, "Insufficient PSCL balance.");
        _;
    }

    // ---------------------------------------------------------------

    
    function register(string memory username) public {
        require(!users[msg.sender].registered, "Already registered.");
        require(!usernameTaken[username], "Username already taken");
        require(token.balanceOf(msg.sender) >= 5 * 10 ** 18, "Account funds missing, contact help.");//Admin must have already minted 5 PSCL to this wallet.

        users[msg.sender] = User({
            registered: true,
            username: username
        });
        usernameTaken[username] = true;

        emit UserRegistered(msg.sender, username);
    }
    
    function getUser(address userAddress) public view returns (string memory) {
    return users[userAddress].username;
    }

    // ---------------------------------------------------------------

    function createPost(string memory content) public hasRegistered hasBalance(POST_COST) {
        token.transferFrom(msg.sender, address(0xdead), POST_COST);

        posts[postCount] = Post({
            postID: postCount,
            author: msg.sender,
            content: content,
            timestamp: block.timestamp,
            score: 0,
            replyCount: 0
        });

        emit PostCreated(postCount, msg.sender, content);
        postCount++;
    }

    function createReply(uint256 postId, string memory content) public hasRegistered hasBalance(REPLY_COST) {
        require(postId < postCount, "Post does not exist.");
        token.transferFrom(msg.sender, address(0xdead), REPLY_COST);

        replies[postId].push(Reply({
            author: msg.sender,
            content: content,
            timestamp: block.timestamp,
            score: 0
        }));

        posts[postId].replyCount++;
        emit ReplyCreated(postId, msg.sender, content);
    }

    function getReplies(uint256 postId) public view returns (Reply[] memory) {
    return replies[postId];
    }
    // ---------------------------------------------------------------

    //transfers vote cost from voter to poster
    function upvote(uint256 postId) public hasRegistered hasBalance(VOTE_COST) {
        require(postId < postCount, "Post does not exist.");
        require(!hasVoted[postId][msg.sender], "Already voted on this post.");
        require(posts[postId].author != msg.sender, "Cannot vote on your own post.");

        token.transferFrom(msg.sender, posts[postId].author, VOTE_COST);

        posts[postId].score++;
        hasVoted[postId][msg.sender] = true;

        emit Upvoted(postId, msg.sender);
    }

    // burns vote cost from both voter and poster
    function downvote(uint256 postId) public hasRegistered hasBalance(VOTE_COST) {
        require(postId < postCount, "Post does not exist.");
        require(!hasVoted[postId][msg.sender], "Already voted on this post.");
        require(posts[postId].author != msg.sender, "Cannot vote on your own post.");

        token.transferFrom(msg.sender, address(0xdead), VOTE_COST);

        if (token.balanceOf(posts[postId].author) >= VOTE_COST) {
            token.transferFrom(posts[postId].author, address(0xdead), VOTE_COST);
        }

        posts[postId].score--;
        hasVoted[postId][msg.sender] = true;

        emit Downvoted(postId, msg.sender);
    }
}