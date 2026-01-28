const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("HomeTransaction", function () {
  let HomeTransaction;
  let homeTransaction;
  let owner;
  let seller;
  let buyer;
  let realtor;
  let addrs;

  beforeEach(async function () {
    [owner, seller, buyer, realtor, ...addrs] = await ethers.getSigners();
    HomeTransaction = await ethers.getContractFactory("HomeTransaction");
    
    // Deploy parameters
    const depositPercentage = 10;
    const price = ethers.utils.parseEther("100");
    const realtorFee = ethers.utils.parseEther("5"); // 5 ETH fee (5%)
    
    homeTransaction = await HomeTransaction.deploy(
        "123 Main St",
        "12345",
        "Test City",
        realtorFee,
        price,
        realtor.address,
        seller.address,
        buyer.address
    );
    await homeTransaction.deployed();
  });

  it("Should allow withdrawal preventing underflow", async function () {
    const price = ethers.utils.parseEther("100");
    // Buyer deposits 10%
    const depositAmount = ethers.utils.parseEther("10"); 
    
    // 1. Seller signs
    await homeTransaction.connect(seller).sellerSignContract();
    
    // 2. Buyer signs and deposits
    await homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: depositAmount });
    
    // 3. Realtor accepts
    await homeTransaction.connect(realtor).realtorReviewedClosingConditions(true);
    
    // 4. Withdraw (simulating cancellation)
    // We need to wait for deadline or be buyer. Buyer can withdraw before deadline? 
    // Logic: "Only buyer can withdraw before transaction deadline"
    
    // Verify initial balance of seller
    const sellerInitialBalance = await seller.getBalance();
    const realtorInitialBalance = await realtor.getBalance();

    await homeTransaction.connect(buyer).anyWithdrawFromTransaction();
    
    // Expected: 
    // Deposit (10) > Fee (5).
    // Seller gets Deposit - Fee = 5
    // Realtor gets Fee = 5
    
    const sellerFinalBalance = await seller.getBalance();
    const realtorFinalBalance = await realtor.getBalance();
    
    expect(sellerFinalBalance.sub(sellerInitialBalance)).to.equal(ethers.utils.parseEther("5"));
    expect(realtorFinalBalance.sub(realtorInitialBalance)).to.equal(ethers.utils.parseEther("5"));
  });

  it("Should handle deposit < fee gracefully (Fix Verification)", async function () {
     // Redeploy with high fee to test fixing the underflow bug
    const price = ethers.utils.parseEther("100");
    const realtorFee = ethers.utils.parseEther("15"); // 15 ETH fee
    
    homeTransaction = await HomeTransaction.deploy(
        "123 Main St",
        "12345",
        "Test City",
        realtorFee,
        price,
        realtor.address,
        seller.address,
        buyer.address
    );
    await homeTransaction.deployed();

    // Buyer deposits 10% = 10 ETH
    const depositAmount = ethers.utils.parseEther("10"); 

    await homeTransaction.connect(seller).sellerSignContract();
    await homeTransaction.connect(buyer).buyerSignContractAndPayDeposit({ value: depositAmount });
    await homeTransaction.connect(realtor).realtorReviewedClosingConditions(true);

    // Now deposit (10) < Fee (15). Old code would revert (underflow).
    // New code should give all 10 to realtor.
    
    const realtorInitialBalance = await realtor.getBalance();
    const sellerInitialBalance = await seller.getBalance();

    await homeTransaction.connect(buyer).anyWithdrawFromTransaction();

    const realtorFinalBalance = await realtor.getBalance();
    const sellerFinalBalance = await seller.getBalance();

    // Realtor gets full deposit (10)
    expect(realtorFinalBalance.sub(realtorInitialBalance)).to.equal(depositAmount);
    // Seller gets 0
    expect(sellerFinalBalance.sub(sellerInitialBalance)).to.equal(0);
  });
});
