Feature: Invitaciones
  In order to bring people to my private plans
  As a meetup organizer
  I want to invite users and let them accept or decline the invitation

  Scenario: El organizador invita a un usuario y la ve en Enviadas
    Given a private meetup created by a test user
    And a second test user
    When I open the meetup detail page as the owner
    And I invite the visitor to the meetup
    Then I should see that the invitation was sent
    When I open my sent invitations as the owner
    Then I should see a pending invitation to the visitor

  Scenario: No se puede invitar dos veces a la misma persona
    Given a private meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open the meetup detail page as the owner
    And I invite the visitor to the meetup
    Then I should see that the visitor is already invited

  Scenario: La persona invitada sabe cómo unirse a la quedada privada
    Given a private meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open the meetup detail page as the visitor
    Then I should see how to join through my invitation

  Scenario: Al aceptar, la quedada aparece en Participo
    Given a private meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open my received invitations as the visitor
    Then I should see a pending invitation from the owner
    When I accept the invitation
    Then I should see the invitation as "Aceptada"
    And I should not be able to answer the invitation
    When I open the "Participo" tab as the visitor
    Then I should see my confirmed participation

  Scenario: Al rechazar, la invitación queda respondida
    Given a private meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open my received invitations as the visitor
    And I decline the invitation
    Then I should see the invitation as "Rechazada"
    And I should not be able to answer the invitation
    And I should see that I no longer have access to the meetup

  Scenario: Desde el detalle de la quedada puedo aceptar la invitación
    Given a private meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open the meetup detail page as the visitor
    Then I should see accept or decline buttons for my pending invitation
    When I accept the invitation from the meetup detail
    And I should not see accept or decline buttons anymore
    When I open my received invitations as the visitor
    Then I should see the invitation as "Aceptada"
    And I should not be able to answer the invitation
    When I open the "Participo" tab as the visitor
    Then I should see my confirmed participation

  Scenario: Desde el detalle de la quedada puedo rechazar la invitación
    Given a private meetup created by a test user
    And a second test user
    And an invitation for the visitor to the meetup
    When I open the meetup detail page as the visitor
    Then I should see accept or decline buttons for my pending invitation
    When I decline the invitation from the meetup detail
    And I should not see accept or decline buttons anymore
    When I open my received invitations as the visitor
    Then I should see the invitation as "Rechazada"
    And I should not be able to answer the invitation
