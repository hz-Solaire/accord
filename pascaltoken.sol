// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract PascalToken is ERC20 {

    address public admin;

    constructor() ERC20("Pascal Token", "PSCL") {
        admin = msg.sender;
        _mint(msg.sender, 10000 * 10 ** 18);
    }

    function mint(address to, uint256 amount) public {
        require(msg.sender == admin, "Only admin can mint");
        _mint(to, amount);
    }
}